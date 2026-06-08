const canvas = document.querySelector("#gameCanvas");
const ctx = canvas.getContext("2d");
const menu = document.querySelector("#menu");
const startButton = document.querySelector("#startButton");
const backButton = document.querySelector("#backButton");
const appleButton = document.querySelector("#appleButton");
const volumeSlider = document.querySelector("#volumeSlider");
const volumeValue = document.querySelector("#volumeValue");
const scoreLabel = document.querySelector("#scoreLabel");
const bestLabel = document.querySelector("#bestLabel");
const choices = [...document.querySelectorAll(".choice")];
const video = document.querySelector("#badAppleVideo");

const dinoTypes = {
    classic: {
        body: "#17181b",
        accent: "#e14d3a",
        width: 48,
        height: 66,
        jump: -820,
        gravity: 2200,
    },
    swift: {
        body: "#145d64",
        accent: "#e0ad3b",
        width: 44,
        height: 58,
        jump: -880,
        gravity: 2320,
    },
    chunk: {
        body: "#2a2f36",
        accent: "#2b8c84",
        width: 58,
        height: 72,
        jump: -760,
        gravity: 2060,
    },
};

const state = {
    mode: "menu",
    selectedDino: "classic",
    score: 0,
    best: Number(localStorage.getItem("badAppleDinoBest") || 0),
    speed: 380,
    baseSpeed: 390,
    gravity: dinoTypes.classic.gravity,
    groundY: 286,
    nextObstacle: 0,
    obstacles: [],
    clouds: [],
    lastTime: 0,
    player: {
        x: 118,
        y: 0,
        w: dinoTypes.classic.width,
        h: dinoTypes.classic.height,
        vy: 0,
        grounded: true,
    },
    appleBuffer: document.createElement("canvas"),
    loopTimer: 0,
};

state.appleBuffer.width = 128;
state.appleBuffer.height = 72;
const appleCtx = state.appleBuffer.getContext("2d", { willReadFrequently: true });

function fitCanvas() {
    const ratio = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.round(rect.width * ratio);
    canvas.height = Math.round(rect.height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    state.groundY = rect.height - Math.max(86, rect.height * 0.16);
}

function view() {
    const rect = canvas.getBoundingClientRect();
    return { w: rect.width, h: rect.height };
}

function formatScore(value) {
    return String(Math.floor(value)).padStart(5, "0");
}

function updateLabels() {
    scoreLabel.textContent = formatScore(state.score);
    bestLabel.textContent = `HI ${formatScore(state.best)}`;
    document.body.dataset.mode = state.mode;
    document.body.dataset.speed = String(Math.round(state.speed));
    document.body.dataset.obstacles = state.obstacles.map((item) => item.kind).join(",");
}

function updateVolume() {
    const volume = Number(volumeSlider.value);
    video.volume = volume / 100;
    volumeValue.textContent = `${volume}%`;
    if (volume > 0) {
        video.muted = false;
    }
}

function applySelectedDino() {
    const dino = dinoTypes[state.selectedDino];
    state.player.w = dino.width;
    state.player.h = dino.height;
    state.gravity = dino.gravity;
}

function chooseDino(type) {
    state.selectedDino = type;
    applySelectedDino();
    choices.forEach((choice) => {
        choice.classList.toggle("is-active", choice.dataset.dino === type);
    });
    if (state.mode === "menu") {
        resetDino();
        drawMenuPreview();
    }
}

function showMenu() {
    state.mode = "menu";
    document.querySelector(".stage").classList.remove("is-apple");
    menu.classList.remove("is-hidden");
    backButton.style.display = "none";
    video.pause();
    video.currentTime = 0;
    resetDino();
    drawMenuPreview();
}

function startSelectedMode() {
    menu.classList.add("is-hidden");
    backButton.style.display = "block";
    startDino();
}

function resetDino() {
    state.score = 0;
    applySelectedDino();
    state.speed = state.baseSpeed;
    state.nextObstacle = 0.55;
    state.obstacles = [];
    state.clouds = [
        { x: 180, y: 78, s: 0.9 },
        { x: 520, y: 54, s: 1.2 },
        { x: 790, y: 90, s: 0.75 },
    ];
    state.player.y = state.groundY - state.player.h;
    state.player.vy = 0;
    state.player.grounded = true;
    updateLabels();
}

function startDino() {
    state.mode = "dino";
    document.querySelector(".stage").classList.remove("is-apple");
    resetDino();
    state.lastTime = performance.now();
    ensureAnimation();
}

function startApple() {
    state.mode = "apple";
    document.querySelector(".stage").classList.add("is-apple");
    menu.classList.add("is-hidden");
    backButton.style.display = "block";
    state.score = 0;
    video.currentTime = 0;
    updateVolume();
    video.muted = false;
    const playAttempt = video.play();
    if (playAttempt) {
        playAttempt.catch(() => {
            video.muted = true;
            video.play().catch(() => {});
        });
    } else {
        video.muted = true;
        video.play().catch(() => {});
    }
    state.lastTime = performance.now();
    ensureAnimation();
}

function jump() {
    if (state.mode !== "dino") {
        return;
    }

    if (state.player.grounded) {
        state.player.vy = dinoTypes[state.selectedDino].jump;
        state.player.grounded = false;
    }
}

function gameOver() {
    state.mode = "gameover";
    state.best = Math.max(state.best, state.score);
    localStorage.setItem("badAppleDinoBest", String(Math.floor(state.best)));
    updateLabels();
}

function spawnObstacle(width) {
    const difficulty = Math.min(1, state.score / 260);
    const roll = Math.random();
    let kind = "cactus";
    if (roll > 0.82) {
        kind = "gate";
    } else if (roll > 0.64) {
        kind = "tower";
    } else if (roll > 0.45) {
        kind = "spike";
    } else if (roll > 0.25) {
        kind = "stump";
    }

    const baseTall = 8 + difficulty * 18;
    const dimensions = {
        cactus: { w: 26 + Math.random() * 14, h: 58 + baseTall + Math.random() * 16 },
        tower: { w: 32 + Math.random() * 12, h: 74 + baseTall + Math.random() * 18 },
        spike: { w: 48 + Math.random() * 16, h: 48 + baseTall + Math.random() * 14 },
        gate: { w: 38 + Math.random() * 12, h: 78 + baseTall + Math.random() * 18 },
        stump: { w: 46 + Math.random() * 16, h: 52 + baseTall + Math.random() * 14 },
    }[kind];

    const h = Math.min(dimensions.h, 112);
    const w = dimensions.w;
    const x = width + 20;
    state.obstacles.push({
        x,
        y: state.groundY - h,
        w,
        h,
        kind,
    });
}

function updateDino(dt) {
    const { w } = view();
    const player = state.player;

    state.score += dt * 13;
    state.speed = state.baseSpeed + Math.min(760, state.score * 8.5);
    state.nextObstacle -= dt;

    if (state.nextObstacle <= 0) {
        spawnObstacle(w);
        const densityPressure = Math.min(0.58, state.score / 360);
        const randomWindow = Math.max(0.22, 0.75 - densityPressure * 0.5);
        state.nextObstacle = Math.max(0.34, 0.98 + Math.random() * randomWindow - densityPressure);
    }

    player.vy += state.gravity * dt;
    player.y += player.vy * dt;

    const floor = state.groundY - player.h;
    if (player.y >= floor) {
        player.y = floor;
        player.vy = 0;
        player.grounded = true;
    }

    for (const obstacle of state.obstacles) {
        obstacle.x -= state.speed * dt;
    }
    state.obstacles = state.obstacles.filter((obstacle) => obstacle.x + obstacle.w > -10);

    for (const cloud of state.clouds) {
        cloud.x -= dt * 32 * cloud.s;
        if (cloud.x < -80) {
            cloud.x = w + 40;
            cloud.y = 42 + Math.random() * 76;
        }
    }

    for (const obstacle of state.obstacles) {
        const inset = 10;
        const obstacleInset = obstacle.kind === "gate" ? 8 : 6;
        const collisionTop = obstacle.y + obstacle.h * 0.14;
        const collisionBottom = obstacle.y + obstacle.h;
        const hit = player.x + inset < obstacle.x + obstacle.w - obstacleInset
            && player.x + player.w - inset > obstacle.x + obstacleInset
            && player.y + inset < collisionBottom
            && player.y + player.h - inset > collisionTop;
        if (hit) {
            gameOver();
            break;
        }
    }

    updateLabels();
}

function drawCloud(cloud) {
    ctx.save();
    ctx.translate(cloud.x, cloud.y);
    ctx.strokeStyle = "#8b8f85";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 20);
    ctx.lineTo(60, 20);
    ctx.moveTo(12, 20);
    ctx.quadraticCurveTo(18, 2, 34, 14);
    ctx.quadraticCurveTo(44, 2, 54, 20);
    ctx.stroke();
    ctx.restore();
}

function drawPlayer() {
    const p = state.player;
    const dino = dinoTypes[state.selectedDino];
    const run = Math.floor(state.score * 5) % 2;

    ctx.fillStyle = dino.body;
    if (state.selectedDino === "swift") {
        ctx.fillRect(p.x + 4, p.y + 18, p.w - 12, p.h - 24);
        ctx.fillRect(p.x + 22, p.y + 2, 30, 23);
        ctx.fillRect(p.x + 48, p.y + 10, 10, 5);
        ctx.fillRect(p.x + 30, p.y + 8, 5, 5);
        ctx.fillRect(p.x - 12, p.y + 34, 18, 6);
    } else if (state.selectedDino === "chunk") {
        ctx.fillRect(p.x, p.y + 18, 43, 48);
        ctx.fillRect(p.x + 25, p.y, 34, 28);
        ctx.fillRect(p.x + 54, p.y + 10, 10, 7);
        ctx.fillRect(p.x + 35, p.y + 8, 5, 5);
        ctx.fillRect(p.x - 14, p.y + 36, 20, 10);
    } else {
        ctx.fillRect(p.x, p.y + 16, 34, 42);
        ctx.fillRect(p.x + 21, p.y, 30, 25);
        ctx.fillRect(p.x + 46, p.y + 8, 8, 6);
        ctx.fillRect(p.x + 31, p.y + 7, 5, 5);
        ctx.fillRect(p.x - 12, p.y + 30, 18, 8);
    }

    ctx.fillStyle = dino.accent;
    ctx.fillRect(p.x + 9, p.y + p.h - 7, 10, 13 + run * 5);
    ctx.fillRect(p.x + p.w - 19, p.y + p.h - 7, 10, 18 - run * 5);
}

function drawObstacle(obstacle) {
    ctx.fillStyle = "#17181b";
    if (obstacle.kind === "tower") {
        ctx.fillRect(obstacle.x, obstacle.y, obstacle.w, obstacle.h);
        ctx.fillStyle = "#fbf5e8";
        ctx.fillRect(obstacle.x + 8, obstacle.y + 12, obstacle.w - 16, 10);
        ctx.fillRect(obstacle.x + 8, obstacle.y + 36, obstacle.w - 16, 10);
        return;
    }

    if (obstacle.kind === "spike") {
        ctx.beginPath();
        ctx.moveTo(obstacle.x, obstacle.y + obstacle.h);
        ctx.lineTo(obstacle.x + obstacle.w * 0.5, obstacle.y);
        ctx.lineTo(obstacle.x + obstacle.w, obstacle.y + obstacle.h);
        ctx.closePath();
        ctx.fill();
        ctx.fillRect(obstacle.x + obstacle.w * 0.18, obstacle.y + obstacle.h - 16, obstacle.w * 0.64, 16);
        return;
    }

    if (obstacle.kind === "gate") {
        const post = obstacle.w * 0.28;
        ctx.fillRect(obstacle.x, obstacle.y, post, obstacle.h);
        ctx.fillRect(obstacle.x + obstacle.w - post, obstacle.y + obstacle.h * 0.18, post, obstacle.h * 0.82);
        ctx.fillRect(obstacle.x, obstacle.y, obstacle.w, 16);
        return;
    }

    if (obstacle.kind === "stump") {
        ctx.fillRect(obstacle.x, obstacle.y + obstacle.h * 0.16, obstacle.w, obstacle.h * 0.84);
        ctx.fillStyle = "#2b8c84";
        ctx.fillRect(obstacle.x + 7, obstacle.y + 8, obstacle.w - 14, 16);
        return;
    }

    ctx.fillRect(obstacle.x + obstacle.w * 0.35, obstacle.y, obstacle.w * 0.3, obstacle.h);
    ctx.fillRect(obstacle.x, obstacle.y + obstacle.h * 0.34, obstacle.w, 10);
    ctx.fillRect(obstacle.x + obstacle.w * 0.1, obstacle.y + obstacle.h * 0.34, 8, obstacle.h * 0.28);
    ctx.fillRect(obstacle.x + obstacle.w * 0.72, obstacle.y + obstacle.h * 0.2, 8, obstacle.h * 0.3);
}

function drawGround() {
    const { w } = view();
    ctx.strokeStyle = "#17181b";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, state.groundY + 1);
    ctx.lineTo(w, state.groundY + 1);
    ctx.stroke();

    ctx.fillStyle = "#8b8f85";
    for (let i = 0; i < 22; i += 1) {
        const x = (i * 91 + Math.floor(state.score * state.speed * 0.045)) % (w + 80) - 40;
        ctx.fillRect(x, state.groundY + 22 + (i % 3) * 8, 18, 2);
    }
}

function drawDino() {
    const { w, h } = view();
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = "#fbf5e8";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#e6efe9";
    ctx.fillRect(0, 0, w, state.groundY + 1);
    state.clouds.forEach(drawCloud);
    drawGround();
    state.obstacles.forEach(drawObstacle);
    drawPlayer();

    if (state.mode === "gameover") {
        ctx.fillStyle = "#17181b";
        ctx.font = "700 42px Consolas, monospace";
        ctx.textAlign = "center";
        ctx.fillText("GAME OVER", w / 2, h / 2 - 20);
        ctx.font = "20px Consolas, monospace";
        ctx.fillText("SPACE / CLICK", w / 2, h / 2 + 18);
        ctx.textAlign = "left";
    }
}

function drawApple() {
    const { w, h } = view();
    ctx.fillStyle = "#050506";
    ctx.fillRect(0, 0, w, h);

    if (video.readyState >= 2) {
        appleCtx.drawImage(video, 0, 0, state.appleBuffer.width, state.appleBuffer.height);
        const image = appleCtx.getImageData(0, 0, state.appleBuffer.width, state.appleBuffer.height).data;
        const cellW = w / state.appleBuffer.width;
        const cellH = h / state.appleBuffer.height;

        ctx.fillStyle = "#f7f2e9";
        for (let y = 0; y < state.appleBuffer.height; y += 1) {
            for (let x = 0; x < state.appleBuffer.width; x += 1) {
                const index = (y * state.appleBuffer.width + x) * 4;
                const brightness = image[index] * 0.299 + image[index + 1] * 0.587 + image[index + 2] * 0.114;
                if (brightness > 118) {
                    ctx.fillRect(x * cellW, y * cellH, Math.ceil(cellW), Math.ceil(cellH));
                }
            }
        }
    }

    if (video.ended) {
        showMenu();
    }
}

function drawMenuPreview() {
    const { w, h } = view();
    ctx.fillStyle = "#fbf5e8";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#e6efe9";
    ctx.fillRect(0, 0, w, state.groundY + 1);
    drawGround();
    drawPlayer();
}

function tick(now) {
    const dt = Math.min((now - state.lastTime) / 1000 || 0, 0.12);
    state.lastTime = now;

    if (state.mode === "dino") {
        updateDino(dt);
        drawDino();
    } else if (state.mode === "gameover") {
        drawDino();
    } else if (state.mode === "apple") {
        drawApple();
    }

}

function ensureAnimation() {
    if (!state.loopTimer) {
        state.lastTime = performance.now();
        state.loopTimer = window.setInterval(() => tick(performance.now()), 1000 / 60);
    }
}

choices.forEach((choice) => {
    choice.addEventListener("click", () => chooseDino(choice.dataset.dino));
});

startButton.addEventListener("click", startSelectedMode);
backButton.addEventListener("click", showMenu);
appleButton.addEventListener("click", startApple);
volumeSlider.addEventListener("input", () => {
    updateVolume();
});

window.addEventListener("keydown", (event) => {
    if (event.code === "Escape") {
        showMenu();
        return;
    }

    if (state.mode === "menu" && ["Digit1", "Digit2", "Digit3"].includes(event.code)) {
        chooseDino(["classic", "swift", "chunk"][Number(event.code.slice(-1)) - 1]);
        return;
    }

    if (state.mode === "menu" && event.code === "Enter") {
        startSelectedMode();
        return;
    }

    if (event.code === "Space" || event.code === "ArrowUp") {
        event.preventDefault();
        if (state.mode === "gameover") {
            startDino();
        } else {
            jump();
        }
    }
});

canvas.addEventListener("pointerdown", () => {
    if (state.mode === "gameover") {
        startDino();
    } else {
        jump();
    }
});

window.addEventListener("resize", () => {
    fitCanvas();
    if (state.mode === "menu") {
        resetDino();
        drawMenuPreview();
    }
});

fitCanvas();
chooseDino("classic");
updateVolume();
showMenu();
ensureAnimation();
