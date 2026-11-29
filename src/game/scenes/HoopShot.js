import { MinigameScene, makeTexture } from './MinigameScene';

const HOOP_DISPLAY_HEIGHT = 320;
// Rim sits this far down the hoop PNG (0 = top edge, 1 = bottom edge).
const RIM_FRACTION_Y = 0.68;
const HOOP_CENTER_Y = 265;
const BALL_SIZE = 84;
const FLIGHT_MS = 560;
const SHOT_COOLDOWN_MS = 380;
const MAKE_POINTS = 20;
const SWISH_POINTS = 30;
const STREAK_BONUS = 5;
const MAX_STREAK_BONUS = 25;

function ensureFallbackTextures(scene) {
    const make = (key, w, h, draw) => makeTexture(scene, key, w, h, draw);

    make('mg-hoopcourtbackground', 1024, 768, (g) => {
        g.fillStyle(0x10204f, 1);
        g.fillRect(0, 0, 1024, 768);
        for (let i = 0; i < 6; i++) {
            g.fillStyle(i % 2 === 0 ? 0x0021a5 : 0xf37021, 0.4);
            g.fillRect(40 + i * 170, 60, 110, 200);
        }
        g.fillStyle(0xd9a45b, 1);
        g.fillRect(0, 520, 1024, 248);
        g.lineStyle(6, 0xffffff, 1);
        g.strokeRect(220, 560, 584, 240);
        g.strokeCircle(512, 560, 120);
    });

    make('mg-hoop', 220, 260, (g) => {
        g.fillStyle(0xffffff, 1);
        g.fillRect(20, 0, 180, 130);
        g.lineStyle(6, 0xd62828, 1);
        g.strokeRect(70, 50, 80, 60);
        g.lineStyle(8, 0xf37021, 1);
        g.strokeEllipse(110, 177, 100, 22);
        g.lineStyle(2, 0xffffff, 0.9);
        for (let i = -4; i <= 4; i++) {
            g.lineBetween(110 + i * 11, 180, 110 + i * 7, 245);
        }
        g.lineBetween(70, 205, 150, 205);
        g.lineBetween(76, 230, 144, 230);
    });

    make('mg-basketball', 64, 64, (g) => {
        g.fillStyle(0xe8742c, 1);
        g.fillCircle(32, 32, 29);
        g.lineStyle(3, 0x2a1b12, 1);
        g.strokeCircle(32, 32, 29);
        g.lineBetween(32, 3, 32, 61);
        g.lineBetween(3, 32, 61, 32);
        g.strokeEllipse(8, 32, 30, 56);
        g.strokeEllipse(56, 32, 30, 56);
    });
}

export class HoopShot extends MinigameScene {
    constructor() {
        super('HoopShot', {
            title: 'HOOP SHOT',
            bestKey: 'clubgator-hoopshot-best',
            returnLandmarkId: 'sports-arena',
            returnLabel: "BACK TO O'DOME",
            seconds: 40,
            introLines: [
                'The hoop keeps moving. Time your shot!',
                `Make a basket = +${MAKE_POINTS}, perfect swish = +${SWISH_POINTS}`,
                'Back-to-back makes earn bonus points',
                '',
                'Move with A / D, arrow keys, or the mouse',
                'Shoot with SPACE or a click'
            ]
        });
    }

    buildWorld() {
        this.balls = [];
        this.streak = 0;
        this.lastShotAt = -Infinity;
        ensureFallbackTextures(this);

        const { width, height } = this.scale;
        this.add.image(width / 2, height / 2, 'mg-hoopcourtbackground')
            .setDisplaySize(width, height)
            .setDepth(0);

        this.hoop = this.add.image(width / 2, HOOP_CENTER_Y, 'mg-hoop').setDepth(4);
        this.hoop.setScale(HOOP_DISPLAY_HEIGHT / this.hoop.height);
        this.hoopPhase = 0;

        this.createGator(745, 160, 143);
        this.enableSteering({ clickToMove: false });

        this.input.keyboard.on('keydown-SPACE', () => this.shoot());
        this.input.on('pointerdown', () => this.shoot());
    }

    onRoundEnd() {
        this.balls.forEach((ball) => ball.destroy());
        this.balls = [];
        this.resetGatorPose();
    }

    get rimY() {
        return this.hoop.y - this.hoop.displayHeight / 2 + this.hoop.displayHeight * RIM_FRACTION_Y;
    }

    get rimTolerance() {
        return Math.max(36, this.hoop.displayWidth * 0.2);
    }

    shoot() {
        if (!this.playing) return;
        if (this.elapsedMs - this.lastShotAt < SHOT_COOLDOWN_MS) return;
        this.lastShotAt = this.elapsedMs;

        const startX = this.gator.x;
        const startY = this.floorY - this.gatorH * 0.75;
        const endY = this.rimY;

        const ball = this.add.image(startX, startY, 'mg-basketball').setDepth(5);
        const baseScale = BALL_SIZE / Math.max(ball.width, ball.height);
        ball.setScale(baseScale);
        this.balls.push(ball);

        const progress = { t: 0 };
        this.tweens.add({
            targets: progress,
            t: 1,
            duration: FLIGHT_MS,
            ease: 'Sine.easeOut',
            onUpdate: () => {
                const t = progress.t;
                ball.x = startX;
                ball.y = startY + (endY - startY) * t - Math.sin(t * Math.PI) * 70;
                ball.setScale(baseScale * (1 - 0.45 * t));
                ball.angle += 9;
            },
            onComplete: () => this.resolveShot(ball, baseScale * 0.55)
        });
    }

    resolveShot(ball, scale) {
        if (!ball.active) return;
        const offset = Math.abs(ball.x - this.hoop.x);
        const made = offset <= this.rimTolerance;

        if (made) {
            const swish = offset <= this.rimTolerance * 0.4;
            this.streak += 1;
            const bonus = Math.min(MAX_STREAK_BONUS, (this.streak - 1) * STREAK_BONUS);
            const points = (swish ? SWISH_POINTS : MAKE_POINTS) + bonus;
            this.addScore(points);
            this.floatText(
                this.hoop.x,
                this.rimY - 40,
                `${swish ? 'SWISH! ' : ''}+${points}`,
                '#fde047'
            );

            ball.setDepth(3);
            this.tweens.add({
                targets: ball,
                y: ball.y + 110,
                scale: scale * 0.8,
                alpha: 0,
                duration: 360,
                ease: 'Quad.easeIn',
                onComplete: () => this.removeBall(ball)
            });
            this.tweens.add({
                targets: this.hoop,
                scaleY: this.hoop.scaleY * 1.04,
                duration: 80,
                yoyo: true
            });
        } else {
            this.streak = 0;
            this.floatText(ball.x, ball.y - 30, 'MISS', '#ff6b6b');
            const side = ball.x < this.hoop.x ? -1 : 1;
            this.tweens.add({
                targets: ball,
                x: ball.x + side * 120,
                y: ball.y + 150,
                alpha: 0,
                duration: 480,
                ease: 'Quad.easeIn',
                onComplete: () => this.removeBall(ball)
            });
        }
    }

    removeBall(ball) {
        const index = this.balls.indexOf(ball);
        if (index >= 0) this.balls.splice(index, 1);
        ball.destroy();
    }

    tick(dt) {
        this.steerGator(dt);

        // the hoop sweeps faster the longer the round runs
        const seconds = this.elapsedMs / 1000;
        const speed = 1.1 + seconds * 0.035;
        this.hoopPhase += speed * dt;
        const { width } = this.scale;
        const amplitude = width / 2 - this.hoop.displayWidth / 2 - 30;
        this.hoop.x = width / 2 + Math.sin(this.hoopPhase) * amplitude;
    }
}
