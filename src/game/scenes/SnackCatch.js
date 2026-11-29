import { MinigameScene, makeTexture, rand } from './MinigameScene';

const BAD_PENALTY = 15;

const ITEM_TYPES = [
    { key: 'mg-pizza', value: 10, weight: 22, size: 90 },
    { key: 'mg-burger', value: 10, weight: 20, size: 98 },
    { key: 'mg-orangeslice', value: 10, weight: 18, size: 94 },
    { key: 'mg-goldcoin', value: 50, weight: 6, size: 98 },
    { key: 'mg-textbook', value: -BAD_PENALTY, weight: 17, size: 118 },
    { key: 'mg-failedexam', value: -BAD_PENALTY, weight: 17, size: 102 }
];

function pickItemType() {
    const total = ITEM_TYPES.reduce((sum, t) => sum + t.weight, 0);
    let roll = Math.random() * total;
    for (const type of ITEM_TYPES) {
        roll -= type.weight;
        if (roll <= 0) return type;
    }
    return ITEM_TYPES[0];
}

function ensureFallbackTextures(scene) {
    const make = (key, w, h, draw) => makeTexture(scene, key, w, h, draw);

    make('mg-gameroombackground', 1024, 768, (g) => {
        g.fillStyle(0x1b1f4b, 1);
        g.fillRect(0, 0, 1024, 768);
        for (let i = 0; i < 8; i++) {
            g.fillStyle(i % 2 === 0 ? 0x0021a5 : 0xf37021, 0.35);
            g.fillRect(i * 128, 0, 64, 700);
        }
        g.fillStyle(0xf4ead5, 1);
        g.fillRect(0, 700, 1024, 68);
        g.fillStyle(0xbda57d, 1);
        g.fillRect(0, 700, 1024, 6);
    });

    make('mg-pizza', 64, 64, (g) => {
        g.fillStyle(0xf4c542, 1);
        g.fillTriangle(32, 62, 4, 10, 60, 10);
        g.fillStyle(0xd98a2b, 1);
        g.fillRect(4, 4, 56, 9);
        g.fillStyle(0xc0392b, 1);
        g.fillCircle(24, 24, 5);
        g.fillCircle(38, 28, 5);
        g.fillCircle(31, 42, 4);
    });

    make('mg-burger', 64, 64, (g) => {
        g.fillStyle(0xe0a050, 1);
        g.fillRoundedRect(6, 8, 52, 18, 8);
        g.fillStyle(0x6abf4b, 1);
        g.fillRect(4, 28, 56, 6);
        g.fillStyle(0x6b3e1e, 1);
        g.fillRect(6, 34, 52, 10);
        g.fillStyle(0xe0a050, 1);
        g.fillRoundedRect(6, 46, 52, 12, 5);
    });

    make('mg-orangeslice', 64, 64, (g) => {
        g.fillStyle(0xf37021, 1);
        g.fillCircle(32, 32, 28);
        g.fillStyle(0xffc27a, 1);
        g.fillCircle(32, 32, 22);
        g.lineStyle(2, 0xf37021, 1);
        for (let a = 0; a < 4; a++) {
            const rad = (a * Math.PI) / 4;
            g.lineBetween(
                32 - Math.cos(rad) * 22,
                32 - Math.sin(rad) * 22,
                32 + Math.cos(rad) * 22,
                32 + Math.sin(rad) * 22
            );
        }
    });

    make('mg-goldcoin', 64, 64, (g) => {
        g.fillStyle(0xb8860b, 1);
        g.fillCircle(32, 32, 29);
        g.fillStyle(0xffd23f, 1);
        g.fillCircle(32, 32, 26);
        g.fillStyle(0xf5b800, 1);
        g.fillCircle(32, 32, 17);
    });

    make('mg-textbook', 64, 64, (g) => {
        g.fillStyle(0x0021a5, 1);
        g.fillRect(10, 6, 44, 52);
        g.fillStyle(0x001366, 1);
        g.fillRect(10, 6, 8, 52);
        g.fillStyle(0xfff8ea, 1);
        g.fillRect(24, 14, 24, 14);
        g.fillStyle(0xffffff, 1);
        g.fillRect(52, 8, 4, 48);
    });

    make('mg-failedexam', 64, 64, (g) => {
        g.fillStyle(0xffffff, 1);
        g.fillRect(12, 6, 40, 52);
        g.fillStyle(0xcccccc, 1);
        g.fillRect(18, 48, 28, 3);
        g.fillStyle(0xd62828, 1);
        g.fillRect(22, 14, 6, 30);
        g.fillRect(22, 14, 20, 6);
        g.fillRect(22, 26, 15, 5);
    });
}

export class SnackCatch extends MinigameScene {
    constructor() {
        super('SnackCatch', {
            title: 'GATOR SNACK CATCH',
            bestKey: 'clubgator-snackcatch-best',
            returnLandmarkId: 'student-union',
            returnLabel: 'BACK TO REITZ',
            seconds: 45,
            introLines: [
                'Catch the yummy snacks!',
                'Pizza, burgers & orange slices = +10',
                'Golden coins = +50',
                `Dodge textbooks & failed exams = -${BAD_PENALTY}`,
                '',
                'Move with A / D, arrow keys, or the mouse'
            ]
        });
    }

    buildWorld() {
        this.items = [];
        ensureFallbackTextures(this);

        const { width, height } = this.scale;
        this.add.image(width / 2, height / 2, 'mg-gameroombackground')
            .setDisplaySize(width, height)
            .setDepth(0);

        this.createGator(715);
        this.enableSteering();
    }

    onRoundStart() {
        this.scheduleSpawn();
    }

    onRoundEnd() {
        this.spawnTimer?.remove();
        this.items.forEach((item) => item.destroy());
        this.items = [];
        this.resetGatorPose();
    }

    scheduleSpawn() {
        const delay = Math.max(260, 600 - (this.elapsedMs / 1000) * 10);
        this.spawnTimer = this.time.delayedCall(delay, () => {
            if (!this.playing) return;
            this.spawnItem();
            this.scheduleSpawn();
        });
    }

    spawnItem() {
        const type = pickItemType();
        const { width } = this.scale;
        const item = this.add.image(rand(60, width - 60), -type.size, type.key).setDepth(5);
        item.setScale(type.size / Math.max(item.width, item.height));
        item.itemSize = type.size;
        item.itemValue = type.value;
        item.fallSpeed = rand(300, 400) + (this.elapsedMs / 1000) * 7;
        item.spin = rand(-60, 60);
        this.items.push(item);
    }

    catchItem(item) {
        const good = item.itemValue > 0;
        this.addScore(item.itemValue);
        this.floatText(
            item.x,
            item.y - 20,
            `${good ? '+' : ''}${item.itemValue}`,
            good ? '#fde047' : '#ff6b6b'
        );

        if (good) {
            this.tweens.add({
                targets: this.gator,
                scaleX: this.gator.scaleX * 1.06,
                scaleY: this.gator.scaleY * 1.06,
                duration: 70,
                yoyo: true,
                onComplete: () => this.applyGatorSize()
            });
        } else {
            this.cameras.main.shake(180, 0.008);
            this.cameras.main.flash(120, 255, 80, 80);
        }
    }

    tick(dt) {
        this.steerGator(dt);

        const halfCatch = this.gatorW * 0.42;
        const catchTop = this.floorY - this.gatorH * 0.8;
        const catchBottom = this.floorY - this.gatorH * 0.2;

        for (let i = this.items.length - 1; i >= 0; i--) {
            const item = this.items[i];
            item.y += item.fallSpeed * dt;
            item.angle += item.spin * dt;

            const caught = Math.abs(item.x - this.gator.x) < halfCatch + item.itemSize * 0.25
                && item.y > catchTop
                && item.y < catchBottom;

            if (caught) {
                this.catchItem(item);
                item.destroy();
                this.items.splice(i, 1);
            } else if (item.y > this.scale.height + item.itemSize) {
                item.destroy();
                this.items.splice(i, 1);
            }
        }
    }
}
