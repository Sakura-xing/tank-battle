const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

canvas.width = 600;
canvas.height = 500;

const startBtn = document.getElementById('startBtn');
const restartBtn = document.getElementById('restartBtn');
const scoreDisplay = document.getElementById('score');
const livesDisplay = document.getElementById('lives');

let gameRunning = false;
let score = 0;
let lives = 3;
let animationId;
let keys = {};

const player = {
    x: canvas.width / 2 - 20,
    y: canvas.height - 60,
    width: 40,
    height: 40,
    speed: 4,
    color: '#00ff88',
    direction: 'up',
    bullets: [],
    canShoot: true,
    shootCooldown: 300
};

let enemies = [];
let enemyBullets = [];
let enemySpawnInterval;
let enemyShootInterval;

const enemyTypes = [
    { color: '#ff6b6b', speed: 1.5, shootChance: 0.02 },
    { color: '#ffcc00', speed: 2, shootChance: 0.03 },
    { color: '#ff44ff', speed: 2.5, shootChance: 0.04 }
];

function createEnemy() {
    const type = enemyTypes[Math.floor(Math.random() * enemyTypes.length)];
    const enemy = {
        x: Math.random() * (canvas.width - 40),
        y: -40,
        width: 35,
        height: 35,
        speed: type.speed,
        color: type.color,
        direction: 'down',
        bullets: [],
        shootChance: type.shootChance,
        moveTimer: 0,
        moveDirection: Math.random() < 0.5 ? 'left' : 'right'
    };
    enemies.push(enemy);
}

function drawTank(tank, isPlayer = false) {
    ctx.save();
    ctx.translate(tank.x + tank.width / 2, tank.y + tank.height / 2);

    let rotation = 0;
    switch (tank.direction) {
        case 'up': rotation = 0; break;
        case 'down': rotation = Math.PI; break;
        case 'left': rotation = -Math.PI / 2; break;
        case 'right': rotation = Math.PI / 2; break;
    }
    ctx.rotate(rotation);

    ctx.fillStyle = tank.color;
    ctx.fillRect(-tank.width / 2, -tank.height / 2, tank.width, tank.height);

    ctx.fillStyle = isPlayer ? '#00cc6a' : '#cc4444';
    ctx.fillRect(-tank.width / 2 + 5, -tank.height / 2 + 5, tank.width - 10, tank.height - 10);

    ctx.fillStyle = '#333';
    ctx.fillRect(-3, -tank.height / 2 - 8, 6, 15);

    if (isPlayer) {
        ctx.fillStyle = '#00ff88';
        ctx.fillRect(-2, -tank.height / 2 - 12, 4, 5);
    }

    ctx.restore();
}

function drawBullet(bullet, color = '#ffff00') {
    ctx.beginPath();
    ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.closePath();

    ctx.beginPath();
    ctx.arc(bullet.x, bullet.y, bullet.radius + 2, 0, Math.PI * 2);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.closePath();
}

function movePlayer() {
    if (keys['ArrowUp'] || keys['KeyW']) {
        player.y -= player.speed;
        player.direction = 'up';
    }
    if (keys['ArrowDown'] || keys['KeyS']) {
        player.y += player.speed;
        player.direction = 'down';
    }
    if (keys['ArrowLeft'] || keys['KeyA']) {
        player.x -= player.speed;
        player.direction = 'left';
    }
    if (keys['ArrowRight'] || keys['KeyD']) {
        player.x += player.speed;
        player.direction = 'right';
    }

    player.x = Math.max(0, Math.min(canvas.width - player.width, player.x));
    player.y = Math.max(0, Math.min(canvas.height - player.height, player.y));
}

function moveEnemies() {
    enemies.forEach(enemy => {
        enemy.y += enemy.speed;
        enemy.moveTimer++;

        if (enemy.moveTimer > 60) {
            enemy.moveTimer = 0;
            if (Math.random() < 0.5) {
                enemy.moveDirection = Math.random() < 0.5 ? 'left' : 'right';
            }
        }

        if (enemy.moveDirection === 'left' && enemy.x > 0) {
            enemy.x -= 1;
        } else if (enemy.moveDirection === 'right' && enemy.x < canvas.width - enemy.width) {
            enemy.x += 1;
        }

        if (Math.random() < enemy.shootChance) {
            shootBullet(enemy, true);
        }
    });

    enemies = enemies.filter(enemy => enemy.y < canvas.height + 50);
}

function moveBullets() {
    player.bullets.forEach(bullet => {
        switch (bullet.direction) {
            case 'up': bullet.y -= bullet.speed; break;
            case 'down': bullet.y += bullet.speed; break;
            case 'left': bullet.x -= bullet.speed; break;
            case 'right': bullet.x += bullet.speed; break;
        }
    });

    enemyBullets.forEach(bullet => {
        bullet.y += bullet.speed;
    });

    player.bullets = player.bullets.filter(bullet =>
        bullet.x > -10 && bullet.x < canvas.width + 10 &&
        bullet.y > -10 && bullet.y < canvas.height + 10
    );

    enemyBullets = enemyBullets.filter(bullet =>
        bullet.x > -10 && bullet.x < canvas.width + 10 &&
        bullet.y > -10 && bullet.y < canvas.height + 10
    );
}

function shootBullet(tank, isEnemy = false) {
    const bullet = {
        x: tank.x + tank.width / 2,
        y: tank.y + tank.height / 2,
        radius: 4,
        speed: 6,
        direction: tank.direction
    };

    if (isEnemy) {
        bullet.y += tank.height / 2 + 5;
        bullet.direction = 'down';
        enemyBullets.push(bullet);
    } else {
        if (!player.canShoot) return;

        player.canShoot = false;
        switch (player.direction) {
            case 'up': bullet.y -= tank.height / 2 + 5; break;
            case 'down': bullet.y += tank.height / 2 + 5; break;
            case 'left': bullet.x -= tank.width / 2 + 5; break;
            case 'right': bullet.x += tank.width / 2 + 5; break;
        }
        player.bullets.push(bullet);

        setTimeout(() => {
            player.canShoot = true;
        }, player.shootCooldown);
    }
}

function checkCollisions() {
    player.bullets.forEach((bullet, bIndex) => {
        enemies.forEach((enemy, eIndex) => {
            if (bullet.x > enemy.x && bullet.x < enemy.x + enemy.width &&
                bullet.y > enemy.y && bullet.y < enemy.y + enemy.height) {
                player.bullets.splice(bIndex, 1);
                enemies.splice(eIndex, 1);
                score += 10;
                scoreDisplay.textContent = `分数: ${score}`;
            }
        });
    });

    enemyBullets.forEach((bullet, bIndex) => {
        if (bullet.x > player.x && bullet.x < player.x + player.width &&
            bullet.y > player.y && bullet.y < player.y + player.height) {
            enemyBullets.splice(bIndex, 1);
            lives--;
            livesDisplay.textContent = `生命: ${lives}`;
            if (lives <= 0) {
                gameOver();
            }
        }
    });

    enemies.forEach((enemy, eIndex) => {
        if (enemy.x < player.x + player.width &&
            enemy.x + enemy.width > player.x &&
            enemy.y < player.y + player.height &&
            enemy.y + enemy.height > player.y) {
            enemies.splice(eIndex, 1);
            lives--;
            livesDisplay.textContent = `生命: ${lives}`;
            if (lives <= 0) {
                gameOver();
            }
        }
    });
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    drawGrid();

    drawTank(player, true);

    enemies.forEach(enemy => drawTank(enemy, false));

    player.bullets.forEach(bullet => drawBullet(bullet, '#00ff88'));
    enemyBullets.forEach(bullet => drawBullet(bullet, '#ff6b6b'));
}

function drawGrid() {
    ctx.strokeStyle = '#1a1a1a';
    ctx.lineWidth = 1;

    for (let x = 0; x < canvas.width; x += 30) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
    }

    for (let y = 0; y < canvas.height; y += 30) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
    }
}

function gameLoop() {
    if (!gameRunning) return;

    movePlayer();
    moveEnemies();
    moveBullets();
    checkCollisions();
    draw();

    animationId = requestAnimationFrame(gameLoop);
}

function startGame() {
    gameRunning = true;
    score = 0;
    lives = 3;
    enemies = [];
    player.bullets = [];
    enemyBullets = [];
    player.x = canvas.width / 2 - 20;
    player.y = canvas.height - 60;

    scoreDisplay.textContent = `分数: ${score}`;
    livesDisplay.textContent = `生命: ${lives}`;

    startBtn.style.display = 'none';
    restartBtn.style.display = 'none';

    enemySpawnInterval = setInterval(createEnemy, 2000);
    gameLoop();
}

function gameOver() {
    gameRunning = false;
    clearInterval(enemySpawnInterval);
    cancelAnimationFrame(animationId);

    ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#ff6b6b';
    ctx.font = 'bold 36px Arial';
    ctx.textAlign = 'center';
    ctx.fillText('游戏结束!', canvas.width / 2, canvas.height / 2 - 20);

    ctx.fillStyle = '#fff';
    ctx.font = '20px Arial';
    ctx.fillText(`最终分数: ${score}`, canvas.width / 2, canvas.height / 2 + 20);

    restartBtn.style.display = 'inline-block';
}

document.addEventListener('keydown', (e) => {
    keys[e.code] = true;

    if (e.code === 'Space' && gameRunning) {
        e.preventDefault();
        shootBullet(player, false);
    }
});

document.addEventListener('keyup', (e) => {
    keys[e.code] = false;
});

startBtn.addEventListener('click', startGame);
restartBtn.addEventListener('click', startGame);

drawGrid();
drawTank(player, true);
