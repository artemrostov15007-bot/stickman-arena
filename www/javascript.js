const App = (() => {
    let canvas, ctx;
    let humanCount = 1;
    let totalPlayers = 4;
    let currentGame = 'jump';
    let gameInterval = null;
    let animationFrameId = null;
    let gameTimeLeft = 30;

    const playerColors = ['#ff0055', '#00ffff', '#ffcc00', '#00ff66'];
    let players = [];
    let gameState = {};
    let particles = [];
    let screenShakeTimer = 0;
    const touches = {};

    function init() {
        canvas = document.getElementById('gameCanvas');
        ctx = canvas.getContext('2d');
        window.addEventListener('resize', autoResize);

        // Мультитач для людей
        window.addEventListener('pointerdown', e => { touches[e.pointerId] = { x: e.clientX, y: e.clientY }; handleTouchAction(); });
        window.addEventListener('pointermove', e => { if(touches[e.pointerId]) { touches[e.pointerId] = { x: e.clientX, y: e.clientY }; handleTouchAction(); } });
        window.addEventListener('pointerup', e => { delete touches[e.pointerId]; });
        window.addEventListener('pointercancel', e => { delete touches[e.pointerId]; });

        autoResize();
    }

    function autoResize() {
        if (!canvas) return;
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
        if (screen.orientation && screen.orientation.lock && window.innerWidth < window.innerHeight) {
            screen.orientation.lock('landscape').catch(() => {});
        }
    }

    function showScreen(screenId) {
        document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
        document.getElementById(screenId).classList.add('active');
        if(screenId === 'screen-game') {
            autoResize();
            initGame();
        } else {
            cancelAnimationFrame(animationFrameId);
            clearInterval(gameInterval);
        }
    }

    function setPlayers(count) {
        humanCount = count;
        document.querySelectorAll('.player-card').forEach((card, idx) => {
            if(idx + 1 === count) card.classList.add('selected');
            else card.classList.remove('selected');
        });
    }

    function startRandomGame() {
        const games = ['jump', 'race', 'push', 'football'];
        currentGame = games[Math.floor(Math.random() * games.length)];
        showScreen('screen-game');
    }

    function startSpecificGame(gameType) {
        currentGame = gameType;
        showScreen('screen-game');
    }

    function spawnParticles(x, y, color, count = 10) {
        for(let i = 0; i < count; i++) {
            let angle = Math.random() * Math.PI * 2;
            let speed = Math.random() * 5 + 2;
            particles.push({
                x: x, y: y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                radius: Math.random() * 4 + 2,
                color: color,
                alpha: 1.0,
                decay: Math.random() * 0.03 + 0.02
            });
        }
    }

    function triggerShake() {
        screenShakeTimer = 15;
    }

    function initGame() {
        players = [];
        particles = [];
        gameTimeLeft = 30;
        
        for(let i = 0; i < totalPlayers; i++) {
            let isAi = (i >= humanCount);
            players.push({
                id: i,
                x: Math.random() * (canvas.width - 150) + 75,
                y: Math.random() * (canvas.height - 150) + 75,
                radius: 24,
                color: playerColors[i],
                score: 0,
                isAi: isAi,
                aiTargetX: Math.random() * canvas.width,
                aiTargetY: Math.random() * canvas.height,
                vx: (Math.random() - 0.5) * 4,
                vy: (Math.random() - 0.5) * 4,
                animTimer: Math.random() * 10
            });
        }

        if(currentGame === 'football') {
            gameState.ball = { x: canvas.width / 2, y: canvas.height / 2, vx: 0, vy: 0, radius: 16 };
        }

        clearInterval(gameInterval);
        gameInterval = setInterval(() => {
            gameTimeLeft--;
            document.getElementById('hudTimer').innerText = `⏱️ ${gameTimeLeft}`;
            if(gameTimeLeft <= 0) endGame();
        }, 1000);

        updateHud();
        cancelAnimationFrame(animationFrameId);
        gameLoop();
    }

    function updateHud() {
        let html = '';
        players.forEach(p => {
            let label = p.isAi ? `🤖 ИИ ${p.id+1}` : `👤 Игрок ${p.id+1}`;
            html += `<div class="score-pill" style="border-color: ${p.color};">${label}: ${p.score}</div>`;
        });
        document.getElementById('hudScores').innerHTML = html;
    }

    function handleTouchAction() {
        if(currentGame === 'race') {
            Object.values(touches).forEach(t => {
                let sectionWidth = canvas.width / totalPlayers;
                let pIdx = Math.floor(t.x / sectionWidth);
                if(players[pIdx] && !players[pIdx].isAi) {
                    players[pIdx].score += 1;
                    spawnParticles(players[pIdx].x, players[pIdx].y, players[pIdx].color, 5);
                    updateHud();
                    if(players[pIdx].score >= 50) endGame(players[pIdx]);
                }
            });
        }
    }

    function gameLoop() {
        ctx.save();
        if(screenShakeTimer > 0) {
            screenShakeTimer--;
            let offsetX = (Math.random() - 0.5) * 10;
            let offsetY = (Math.random() - 0.5) * 10;
            ctx.translate(offsetX, offsetY);
        }

        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Линии разделения экрана
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(canvas.width/2, 0); ctx.lineTo(canvas.width/2, canvas.height); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, canvas.height/2); ctx.lineTo(canvas.width, canvas.height/2); ctx.stroke();

        // Управление людьми
        Object.values(touches).forEach(t => {
            let pIdx = 0;
            if (t.x > canvas.width / 2) pIdx += 1;
            if (t.y > canvas.height / 2) pIdx += 2;
            let p = players[pIdx];
            if(p && !p.isAi) {
                p.vx += (t.x - p.x) * 0.015;
                p.vy += (t.y - p.y) * 0.015;
            }
        });

        // ИИ боты
        players.forEach(p => {
            if(p.isAi) {
                if(currentGame === 'football' && gameState.ball) {
                    p.aiTargetX = gameState.ball.x;
                    p.aiTargetY = gameState.ball.y;
                } else if(currentGame === 'push') {
                    let target = players.reduce((prev, curr) => (curr.id !== p.id && Math.hypot(curr.x - p.x, curr.y - p.y) < Math.hypot(prev.x - p.x, prev.y - p.y)) ? curr : prev, players[0]);
                    if(target) {
                        p.aiTargetX = target.x;
                        p.aiTargetY = target.y;
                    }
                } else {
                    if(Math.hypot(p.x - p.aiTargetX, p.y - p.aiTargetY) < 40 || Math.random() < 0.04) {
                        p.aiTargetX = Math.random() * (canvas.width - 150) + 75;
                        p.aiTargetY = Math.random() * (canvas.height - 150) + 75;
                    }
                }
                p.vx += (p.aiTargetX - p.x) * 0.008;
                p.vy += (p.aiTargetY - p.y) * 0.008;

                if(currentGame === 'race' && Math.random() < 0.18) {
                    p.score += 1;
                    updateHud();
                    if(p.score >= 50) endGame(p);
                }
            }

            p.vx *= 0.92;
            p.vy *= 0.92;
            p.x += p.vx;
            p.y += p.vy;

            if(p.x < p.radius) { p.x = p.radius; p.vx *= -0.5; }
            if(p.x > canvas.width - p.radius) { p.x = canvas.width - p.radius; p.vx *= -0.5; }
            if(p.y < p.radius + 30) { p.y = p.radius + 30; p.vy *= -0.5; }
            if(p.y > canvas.height - p.radius) { p.y = canvas.height - p.radius; p.vy *= -0.5; }

            p.animTimer += Math.hypot(p.vx, p.vy) * 0.1;
        });

        // Столкновения
        for(let i = 0; i < players.length; i++) {
            for(let j = i + 1; j < players.length; j++) {
                let dx = players[j].x - players[i].x;
                let dy = players[j].y - players[i].y;
                let dist = Math.hypot(dx, dy);
                if(dist < players[i].radius + players[j].radius) {
                    let angle = Math.atan2(dy, dx);
                    let overlap = (players[i].radius + players[j].radius) - dist;
                    players[i].x -= Math.cos(angle) * overlap * 0.5;
                    players[i].y -= Math.sin(angle) * overlap * 0.5;
                    players[j].x += Math.cos(angle) * overlap * 0.5;
                    players[j].y += Math.sin(angle) * overlap * 0.5;

                    players[i].vx -= Math.cos(angle) * 2;
                    players[i].vy -= Math.sin(angle) * 2;
                    players[j].vx += Math.cos(angle) * 2;
                    players[j].vy += Math.sin(angle) * 2;

                    if(currentGame === 'push' && Math.random() < 0.2) {
                        triggerShake();
                        spawnParticles((players[i].x + players[j].x)/2, (players[i].y + players[j].y)/2, '#ffcc00', 4);
                    }
                }
            }
        }

        // Рендер мини-игр
        if(currentGame === 'race') {
            let trackHeight = canvas.height / totalPlayers;
            players.forEach((p, idx) => {
                ctx.fillStyle = 'rgba(255,255,255,0.04)';
                ctx.fillRect(50, idx * trackHeight + 20, canvas.width - 100, trackHeight - 40);
                let progressX = 100 + (p.score / 50) * (canvas.width - 200);
                drawStickmanAnimated(progressX, idx * trackHeight + trackHeight / 2, p.color, p.animTimer);
            });
        } else if(currentGame === 'football') {
            let b = gameState.ball;
            b.x += b.vx; b.y += b.vy;
            b.vx *= 0.98; b.vy *= 0.98;
            if(b.x < b.radius || b.x > canvas.width - b.radius) { b.vx *= -1; triggerShake(); }
            if(b.y < b.radius + 30 || b.y > canvas.height - b.radius) { b.vy *= -1; triggerShake(); }

            ctx.shadowColor = '#00ffff';
            ctx.shadowBlur = 15;
            ctx.beginPath(); ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
            ctx.fillStyle = '#fff'; ctx.fill(); ctx.closePath();
            ctx.shadowBlur = 0;

            players.forEach(p => {
                let dist = Math.hypot(b.x - p.x, b.y - p.y);
                if(dist < p.radius + b.radius) {
                    b.vx = (b.x - p.x) * 0.4 + p.vx;
                    b.vy = (b.y - p.y) * 0.4 + p.vy;
                    p.score += 1;
                    triggerShake();
                    spawnParticles(b.x, b.y, p.color, 8);
                    updateHud();
                }
                drawStickmanAnimated(p.x, p.y, p.color, p.animTimer);
            });
        } else {
            players.forEach(p => drawStickmanAnimated(p.x, p.y, p.color, p.animTimer));
        }

        // Частицы
        for(let i = particles.length - 1; i >= 0; i--) {
            let pt = particles[i];
            pt.x += pt.vx;
            pt.y += pt.vy;
            pt.alpha -= pt.decay;
            if(pt.alpha <= 0) {
                particles.splice(i, 1);
                continue;
            }
            ctx.save();
            ctx.globalAlpha = pt.alpha;
            ctx.fillStyle = pt.color;
            ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
        }

        ctx.restore();
        animationFrameId = requestAnimationFrame(gameLoop);
    }

    function drawStickmanAnimated(x, y, color, anim) {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.shadowColor = color;
        ctx.shadowBlur = 10;

        let swing = Math.sin(anim) * 8;

        // Голова
        ctx.beginPath(); ctx.arc(x, y - 16, 11, 0, Math.PI * 2); ctx.stroke();
        // Тело
        ctx.beginPath(); ctx.moveTo(x, y - 5); ctx.lineTo(x, y + 16); ctx.stroke();
        // Руки
        ctx.beginPath(); ctx.moveTo(x - 12, y + swing * 0.5); ctx.lineTo(x + 12, y - swing * 0.5); ctx.stroke();
        // Ноги
        ctx.beginPath(); 
        ctx.moveTo(x, y + 16); ctx.lineTo(x - 12 + swing, y + 32); 
        ctx.moveTo(x, y + 16); ctx.lineTo(x + 12 - swing, y + 32); 
        ctx.stroke();

        ctx.restore();
    }

    function endGame(forcedWinner = null) {
        clearInterval(gameInterval);
        cancelAnimationFrame(animationFrameId);
        let winner = forcedWinner || players.reduce((prev, current) => (prev.score > current.score) ? prev : current);
        let label = winner.isAi ? `🤖 ИИ ${winner.id + 1}` : `👤 Игрок ${winner.id + 1}`;
        document.getElementById('winnerText').innerText = `Победил ${label}! 🎉`;
        showScreen('screen-results');
    }

    window.addEventListener('DOMContentLoaded', init);

    return {
        showScreen,
        setPlayers,
        startRandomGame,
        startSpecificGame
    };
})();