import { Scene } from 'phaser';
import { createPixelButton, playTransitionIn, playTransitionOut } from '../utils/pixelUi';
import { createCoinHud } from '../utils/coinHud';
import { earnCoins } from '../../services/walletService';

export const FONT = '"Press Start 2P", "Pixelify Sans", monospace';
export const rand = (min, max) => min + Math.random() * (max - min);

// Draws stand-in art for a texture that has no PNG in src/assets/minigame.
export function makeTexture(scene, key, w, h, draw) {
    if (scene.textures.exists(key)) return;
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    draw(g);
    g.generateTexture(key, w, h);
    g.destroy();
}

/**
 * Shared shell for timed minigames: HUD, intro panel, countdown clock,
 * results panel, coin payout, and optional gator steering.
 *
 * Subclasses implement buildWorld(), and optionally onRoundStart(),
 * onRoundEnd() and tick(dt).
 */
export class MinigameScene extends Scene {
    constructor(sceneKey, config) {
        super(sceneKey);
        this.config = {
            seconds: 45,
            pointsPerCoin: 5,
            maxCoins: 400,
            introLines: [],
            returnLabel: 'BACK',
            ...config
        };
    }

    init(data) {
        this.skipIntro = Boolean(data?.skipIntro);
    }

    buildWorld() {}
    onRoundStart() {}
    onRoundEnd() {}
    tick() {}

    create() {
        this._isTransitioning = false;
        this.score = 0;
        this.timeLeft = this.config.seconds;
        this.elapsedMs = 0;
        this.playing = false;
        this.best = this.loadBest();

        this.buildWorld();
        this.createHud();
        playTransitionIn(this);

        if (this.skipIntro) {
            this.startRound();
        } else {
            this.showIntro();
        }
    }

    update(time, delta) {
        if (!this.playing) return;
        this.elapsedMs += delta;
        this.tick(delta / 1000, delta);
    }

    loadBest() {
        try {
            return Number(localStorage.getItem(this.config.bestKey)) || 0;
        } catch {
            return 0;
        }
    }

    saveBest(score) {
        try {
            localStorage.setItem(this.config.bestKey, String(score));
        } catch {
            // storage unavailable; best score just won't persist
        }
    }

    createHud() {
        const { width } = this.scale;
        const style = {
            fontFamily: FONT,
            fontSize: '20px',
            color: '#ffffff',
            stroke: '#091338',
            strokeThickness: 6
        };

        this.scoreText = this.add.text(width / 2 - 170, 40, 'SCORE 0', style)
            .setOrigin(0.5).setDepth(20);
        this.timerText = this.add.text(width / 2 + 170, 40, `TIME ${this.config.seconds}`, style)
            .setOrigin(0.5).setDepth(20);

        createPixelButton(this, 100, 40, 'EXIT', {
            variant: 'orange',
            width: 130,
            height: 42,
            fontSize: 13,
            depth: 20,
            onClick: () => this.exitToLocation()
        });
        createCoinHud(this, width - 100, 40, 20);
    }

    addScore(points) {
        this.score = Math.max(0, this.score + points);
        this.scoreText.setText(`SCORE ${this.score}`);
    }

    floatText(x, y, text, color = '#fde047') {
        const label = this.add.text(x, y, text, {
            fontFamily: FONT,
            fontSize: '22px',
            color,
            stroke: '#091338',
            strokeThickness: 5
        }).setOrigin(0.5).setDepth(15);
        this.tweens.add({
            targets: label,
            y: y - 60,
            alpha: 0,
            duration: 800,
            onComplete: () => label.destroy()
        });
    }

    showIntro() {
        const { width, height } = this.scale;
        const overlay = this.add.container(0, 0).setDepth(50);

        const dim = this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.55)
            .setInteractive();
        const panel = this.add.rectangle(width / 2, height / 2, 700, 440, 0xf4ead5)
            .setStrokeStyle(6, 0x0021a5);
        const title = this.add.text(width / 2, height / 2 - 160, this.config.title, {
            fontFamily: FONT,
            fontSize: '28px',
            color: '#0021a5'
        }).setOrigin(0.5);
        const body = this.add.text(width / 2, height / 2 + 5, [
            ...this.config.introLines,
            '',
            `Every ${this.config.pointsPerCoin} points = 1 coin to spend on clothes!`
        ].join('\n'), {
            fontFamily: '"Pixelify Sans", sans-serif',
            fontSize: '24px',
            color: '#2a1b12',
            align: 'center',
            lineSpacing: 6
        }).setOrigin(0.5);

        overlay.add([dim, panel, title, body]);

        const startButton = createPixelButton(this, width / 2, height / 2 + 170, 'START', {
            variant: 'blue',
            width: 220,
            height: 52,
            fontSize: 18,
            depth: 51,
            onClick: () => {
                overlay.destroy(true);
                startButton.destroy();
                this.startRound();
            }
        });
    }

    startRound() {
        this.playing = true;
        this.onRoundStart();
        this.clockEvent = this.time.addEvent({
            delay: 1000,
            loop: true,
            callback: () => {
                this.timeLeft -= 1;
                this.timerText.setText(`TIME ${Math.max(0, this.timeLeft)}`);
                if (this.timeLeft <= 10) this.timerText.setColor('#ff6b6b');
                if (this.timeLeft <= 0) this.endRound();
            }
        });
    }

    endRound() {
        if (!this.playing) return;
        this.playing = false;
        this.clockEvent?.remove();
        this.onRoundEnd();

        const newBest = this.score > this.best;
        if (newBest) {
            this.best = this.score;
            this.saveBest(this.score);
        }
        const reward = Math.min(
            this.config.maxCoins,
            Math.floor(this.score / this.config.pointsPerCoin)
        );
        const saving = earnCoins(reward);
        this.showResults(newBest, reward, saving);
    }

    showResults(newBest, reward, saving) {
        const { width, height } = this.scale;
        const overlay = this.add.container(0, 0).setDepth(50);

        const dim = this.add.rectangle(width / 2, height / 2, width, height, 0x000000, 0.55)
            .setInteractive();
        const panel = this.add.rectangle(width / 2, height / 2, 620, 420, 0xf4ead5)
            .setStrokeStyle(6, 0x0021a5);
        const title = this.add.text(width / 2, height / 2 - 140, "TIME'S UP!", {
            fontFamily: FONT,
            fontSize: '30px',
            color: '#f37021'
        }).setOrigin(0.5);
        const scoreLine = this.add.text(width / 2, height / 2 - 60, `SCORE: ${this.score}`, {
            fontFamily: FONT,
            fontSize: '24px',
            color: '#0021a5'
        }).setOrigin(0.5);
        const bestLine = this.add.text(
            width / 2,
            height / 2 - 10,
            newBest ? 'NEW BEST!' : `BEST: ${this.best}`,
            {
                fontFamily: FONT,
                fontSize: '18px',
                color: newBest ? '#d62828' : '#2a1b12'
            }
        ).setOrigin(0.5);

        overlay.add([dim, panel, title, scoreLine, bestLine]);

        const coinLine = this.add.text(width / 2, height / 2 + 35, `+${reward} COINS`, {
            fontFamily: FONT,
            fontSize: '22px',
            color: '#b8860b',
            stroke: '#fff8ea',
            strokeThickness: 4
        }).setOrigin(0.5).setScale(0.2);
        overlay.add(coinLine);
        saving.then((saved) => {
            if (saved > 0 || reward === 0 || !overlay.active) return;
            coinLine.setText('COINS NOT SAVED').setColor('#d62828').setFontSize('18px');
        });
        this.tweens.add({
            targets: coinLine,
            scale: 1,
            duration: 420,
            ease: 'Back.easeOut',
            delay: 250
        });

        createPixelButton(this, width / 2, height / 2 + 95, 'PLAY AGAIN', {
            variant: 'blue',
            width: 280,
            height: 52,
            fontSize: 16,
            depth: 51,
            onClick: () => this.scene.restart({ skipIntro: true })
        });
        createPixelButton(this, width / 2, height / 2 + 160, this.config.returnLabel, {
            variant: 'orange',
            width: 280,
            height: 52,
            fontSize: 16,
            depth: 51,
            onClick: () => this.exitToLocation()
        });
    }

    exitToLocation() {
        this.playing = false;
        playTransitionOut(this, () => {
            this.scene.start('LocationScene', { landmarkId: this.config.returnLandmarkId });
        });
    }

    // ---- gator + steering (A/D, arrows, mouse) ----

    createGator(floorY, w = 190, h = 170) {
        if (!this.anims.exists('gator-walk-left')) {
            this.anims.create({
                key: 'gator-walk-left',
                frames: [{ key: 'gator-left-1' }, { key: 'gator-left-2' }],
                frameRate: 8,
                repeat: -1
            });
        }
        if (!this.anims.exists('gator-walk-right')) {
            this.anims.create({
                key: 'gator-walk-right',
                frames: [{ key: 'gator-right-1' }, { key: 'gator-right-2' }],
                frameRate: 8,
                repeat: -1
            });
        }

        this.gatorW = w;
        this.gatorH = h;
        this.floorY = floorY;
        this.gator = this.add.sprite(this.scale.width / 2, floorY, 'gator-standing')
            .setOrigin(0.5, 1)
            .setDepth(6);
        this.applyGatorSize();
        this.gatorFacing = 'right';
        this.gatorIsWalking = false;
    }

    applyGatorSize() {
        this.gator.setOrigin(0.5, 1);
        this.gator.setDisplaySize(this.gatorW, this.gatorH);
    }

    enableSteering({ clickToMove = true } = {}) {
        this.targetX = null;
        this.keys = this.input.keyboard.addKeys({
            left: 'A',
            right: 'D',
            leftArrow: 'LEFT',
            rightArrow: 'RIGHT'
        });
        this.input.on('pointermove', (pointer) => {
            if (this.playing) this.targetX = pointer.x;
        });
        if (clickToMove) {
            this.input.on('pointerdown', (pointer) => {
                if (this.playing) this.targetX = pointer.x;
            });
        }
    }

    // Moves the gator from keys/pointer; returns -1, 0 or 1 for walk direction.
    steerGator(dt) {
        const left = this.keys.left.isDown || this.keys.leftArrow.isDown;
        const right = this.keys.right.isDown || this.keys.rightArrow.isDown;
        let dx = 0;

        if (left !== right) {
            dx = left ? -1 : 1;
            this.targetX = null;
            this.gator.x += dx * 700 * dt;
        } else if (this.targetX !== null) {
            const diff = this.targetX - this.gator.x;
            if (Math.abs(diff) > 4) {
                dx = Math.sign(diff);
                this.gator.x += dx * Math.min(Math.abs(diff), 800 * dt);
            }
        }

        const half = this.gatorW / 2;
        this.gator.x = Math.max(half, Math.min(this.scale.width - half, this.gator.x));
        this.updateGatorAnimation(dx);
        return dx;
    }

    updateGatorAnimation(dx) {
        if (dx !== 0) {
            this.gatorFacing = dx < 0 ? 'left' : 'right';
            const key = this.gatorFacing === 'left' ? 'gator-walk-left' : 'gator-walk-right';
            if (!this.gator.anims.isPlaying || this.gator.anims.currentAnim?.key !== key) {
                this.gator.play(key);
            }
            this.applyGatorSize();
            this.gatorIsWalking = true;
        } else if (this.gatorIsWalking) {
            this.gator.anims.stop();
            this.gator.setTexture('gator-standing');
            this.applyGatorSize();
            this.gatorIsWalking = false;
        }
    }

    resetGatorPose() {
        this.gator.anims.stop();
        this.gator.setTexture('gator-standing');
        this.applyGatorSize();
        this.gatorIsWalking = false;
    }
}
