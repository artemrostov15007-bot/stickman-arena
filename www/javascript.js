const App = (() => {
    let canvas, ctx;
    let playerCount = 2;
    let currentGame = 'arena';
    let gameInterval = null;
    let animationFrameId = null;
    let gameTimeLeft = 30;

    const playerColors = ['#ff0055', '#00ffff', '#ffcc00', '#00ff66'];
    let players = [];
    let gameState = {};
    const joysticks = {};

    function init() {
        canvas = document.getElementById('gameCanvas');
        ctx = canvas.getContext('2d');
        window.addEventListener('resize', resizeCanvas);
        resizeCanvas();
    }

    function resizeCanvas() {
        if (!canvas) return;
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }

    function showScreen(screenId) {
        document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
        document.getElementById(screenId).classList.add('active');
        if(screenId === 'screen-game') {
            resizeCanvas();
            initGame();
        } else {
            cancelAnimationFrame(animationFrameId);
            clearInterval(gameInterval);
            document.getElementById('controlsOverlay').innerHTML = '';
        }
    }

    function setPlayers(count) {
        playerCount = count;
        document.querySelectorAll('.player-card').forEach((card, idx) => {
            let val = idx === 0 ? 2 : 4;
            if(val === count) card.classList.add('selected');
            else card.classList.remove('selected');
        });
    }

    function startRandomGame() {
        currentGame = Math.random() < 0.5 ? 'arena' : 'football';
        showScreen('screen-game');
    }

    function startSpecificGame(gameType) {
        currentGame = gameType;
        showScreen('screen-game');
    }

    function initGame() {
        players = [];
        gameTimeLeft = 30;
        document.getElementById('controlsOverlay').innerHTML = '';

        for(let i = 0; i < playerCount; i++) {
            let startX = canvas.width / 4 + (i % 2) * (canvas.width / 2);
            let startY = canvas.height / 4 + Math.floor(i / 2) * (canvas.height / 2);

            players.push({
                id: i,
                x: startX,
                y: startY,
                radius: 22,
                color: playerColors[i],
                score: 0,
                speed: 4.0
            });

            createJoystick(i);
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

    function createJoystick(id) {
        let overlay = document.getElementById('controlsOverlay');
        
        let jx = (id % 2 === 0) ? 110 : canvas.width - 110;
        let jy = (id < 2) ? canvas.height - 130; 
        if(playerCount === 4 && id >= 2) {
            jy = (id === 2) ? 140 : 140;
            jx = (id === 2) ? 110 : canvas.width - 110;
        }

        joysticks[id] = { x: jx, y: jy, dx: 0, dy: 0, active: false, pointerId: null };

        let jElem = document.createElement('div');
        jElem.className = 'virtual-joystick';
        jElem.style.left = jx + 'px';
        jElem.style.top = jy + 'px';

        let thumb = document.createElement('div');
        thumb.className = 'joystick-thumb';
        jElem.appendChild(thumb);
        overlay.appendChild(jElem);

        jElem.addEventListener('pointerdown', e => {
            if(!joysticks[id].active) {
                joysticks[id].active = true;
                joysticks[id].pointerId = e.pointerId;
                updateJoystick(e, jElem, thumb, id);
            }
        });

        window.addEventListener('pointermove', e => {
            if(joysticks[id].active && joysticks[id].pointerId === e.pointerId) {
                updateJoystick(e, jElem, thumb, id);
            }
        });

        window.addEventListener('pointerup', e => {
            if(joysticks[id].active && joysticks[id].pointerId === e.pointerId) {
                joysticks[id].active = false;
                joysticks[id].dx = 0;
                joysticks[id].dy = 0;
                thumb.style.transform = `translate(0px, 0px)`;
            }
        });
    }

    function updateJoystick(e, jElem, thumb, id) {
        let rect = jElem.getBoundingClientRect();
        let centerX = rect.left + rect.width / 2;
        let centerY = rect.top + rect.height / 2;
        
        let dx = e.clientX - centerX;
        let dy = e.clientY - centerY;
        let dist = Math.hypot(dx, dy);
        let maxDist = 38;

        if(dist > maxDist) {
            dx = (dx / dist) * maxDist;
            dy = (dy / dist) * maxDist;
        }

        thumb.style.transform = `translate(${dx}px, ${dy}px)`;
        joysticks[id].dx = dx / maxDist;
        joysticks[id].dy = dy / maxDist;
    }

    function updateHud() {
        let html = '';
        players.forEach(p => {
            html += `<div class="score-pill" style="border-color: ${p.color};">П${p.id+1}: ${p.score}</div>`;
        });
        document.getElementById('hudScores').innerHTML = html;
    }

    function gameLoop() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        ctx.strokeStyle = 'rgba(255,255,255,0.15)';
        ctx.lineWidth = 3;
        if(playerCount === 2) {
            ctx.beginPath(); ctx.moveTo(canvas.width/2, 0); ctx.lineTo(canvas.width/2, canvas.height); ctx.stroke();
        } else if(playerCount === 4) {
            ctx.beginPath(); ctx.moveTo(canvas.width/2, 0); ctx.lineTo(canvas.width/2, canvas.height); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(0, canvas.height/2); ctx.lineTo(canvas.width, canvas.height/2); ctx.stroke();
        }

        players.forEach(p => {
            let j = joysticks[p.id];
            if(j && j.active) {
                p.x += j.dx * p.speed;
                p.y += j.dy * p.speed;
            }

            p.x = Math.max(p.radius, Math.min(canvas.width - p.radius, p.x));
            p.y = Math.max(p.radius + 40, Math.min(canvas.height - p.radius, p.y));
        });

        if(currentGame === 'arena') {
            for(let i = 0; i < players.length; i++) {
                for(let j = i + 1; j < players.length; j++) {
                    let dx = players[j].x - players[i].x;
                    let dy = players[j].y - players[i].y;
                    let dist = Math.hypot(dx, dy);
                    if(dist < 44) {
                        let angle = Math.atan2(dy, dx);
                        players[i].x -= Math.cos(angle) * 2.5;
                        players[i].y -= Math.sin(angle) * 2.5;
                        players[j].x += Math.cos(angle) * 2.5;
                        players[j].y += Math.sin(angle) * 2.5;
                        players[i].score += 1;
                        updateHud();
                    }
                }
            }
        } else if(currentGame === 'football') {
            let b = gameState.ball;
            b.x += b.vx; b.y += b.vy;
            b.vx *= 0.98; b.vy *= 0.98;
            if(b.x < b.radius || b.x > canvas.width - b.radius) b.vx *= -1;
            if(b.y < b.radius + 40 || b.y > canvas.height - b.radius) b.vy *= -1;

            ctx.beginPath(); ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
            ctx.fillStyle = '#fff'; ctx.fill(); ctx.closePath();

            players.forEach(p => {
                let dist = Math.hypot(b.x - p.x, b.y - p.y);
                if(dist < p.radius + b.radius) {
                    b.vx = (b.x - p.x) * 0.4;
                    b.vy = (b.y - p.y) * 0.4;
                    p.score += 1;
                    updateHud();
                }
            });
        }

        players.forEach(drawStickman);
        animationFrameId = requestAnimationFrame(gameLoop);
    }

    function drawStickman(p) {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        // Голова
        ctx.beginPath(); ctx.arc(p.x, p.y - 15, 10, 0, Math.PI * 2); ctx.stroke();
        // Тело
        ctx.beginPath(); ctx.moveTo(p.x, p.y - 5); ctx.lineTo(p.x, p.y + 15); ctx.stroke();
        // Руки
        ctx.beginPath(); ctx.moveTo(p.x - 12, p.y); ctx.lineTo(p.x + 12, p.y); ctx.stroke();
        // Ноги
        ctx.beginPath(); 
        ctx.moveTo(p.x, p.y + 15); ctx.lineTo(p.x - 10, p.y + 30); 
        ctx.moveTo(p.x, p.y + 15); ctx.lineTo(p.x + 10, p.y + 30); 
        ctx.stroke();
    }

    function endGame() {
        clearInterval(gameInterval);
        cancelAnimationFrame(animationFrameId);
        let winner = players.reduce((prev, current) => (prev.score > current.score) ? prev : current);
        document.getElementById('winnerText').innerText = `Победил Игрок ${winner.id + 1}! 🎉`;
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
