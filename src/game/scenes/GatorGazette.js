import { MinigameScene, FONT, makeTexture } from './MinigameScene';
import { createPixelButton } from '../utils/pixelUi';

const RIGHT_POINTS = 10;
const WRONG_POINTS = -5;
const STREAK_BONUS = 2;
const MAX_STREAK_BONUS = 10;
const CARD_Y = 340;
const CARD_DISPLAY_WIDTH = 700;

const HEADLINES = [
    { text: 'Gatorade was invented at UF in 1965.', answer: true },
    { text: "UF's mascots are Albert and Alberta the alligators.", answer: true },
    { text: 'Century Tower holds a 61-bell carillon.', answer: true },
    { text: "Lake Alice is home to the world's largest occupied bat houses.", answer: true },
    { text: "UF's school colors are orange and blue.", answer: true },
    { text: 'The Swamp opened in 1930.', answer: true },
    { text: "The O'Connell Center is nicknamed the O'Dome.", answer: true },
    { text: "Between the 3rd and 4th quarters at the Swamp, fans sing \"I Won't Back Down.\"", answer: true },
    { text: 'Century Tower was built in 1953.', answer: true },
    { text: 'The Reitz Union is the UF student union.', answer: true },
    { text: "Marston is UF's central science library.", answer: true },
    { text: 'Florida teams are called the Gators.', answer: true },
    { text: "UF's mascot is a crocodile named Carl.", answer: false },
    { text: 'Century Tower was built in 1853.', answer: false },
    { text: 'Gatorade was invented at Florida State.', answer: false },
    { text: 'The Swamp seats about 5,000 fans.', answer: false },
    { text: "UF's school colors are green and gold.", answer: false },
    { text: 'Century Tower has only 6 bells.', answer: false },
    { text: 'The Reitz Union is located in Tallahassee.', answer: false },
    { text: "The O'Dome is home to the Gators baseball team.", answer: false },
    { text: 'Alligators are banned from Lake Alice.', answer: false },
    { text: 'The Gators play their football games at the O\'Dome.', answer: false }
];

function shuffled(list) {
    const copy = [...list];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

function ensureFallbackTextures(scene) {
    const make = (key, w, h, draw) => makeTexture(scene, key, w, h, draw);

    make('mg-newsroombackground', 1024, 768, (g) => {
        g.fillStyle(0xd9c7a3, 1);
        g.fillRect(0, 0, 1024, 768);
        g.fillStyle(0xbfa97d, 1);
        g.fillRect(0, 560, 1024, 208);
        g.fillStyle(0x8b5a2b, 1);
        g.fillRect(0, 556, 1024, 10);
        g.fillStyle(0x9ec5e8, 1);
        g.fillRect(70, 90, 180, 220);
        g.fillRect(774, 90, 180, 220);
        g.lineStyle(6, 0x6b4a2a, 1);
        g.strokeRect(70, 90, 180, 220);
        g.strokeRect(774, 90, 180, 220);
    });

    make('mg-newspapercard', 700, 440, (g) => {
        g.fillStyle(0xbda57d, 1);
        g.fillRect(8, 10, 692, 430);
        g.fillStyle(0xfffdf4, 1);
        g.fillRect(0, 0, 692, 430);
        g.lineStyle(4, 0x2a1b12, 1);
        g.strokeRect(0, 0, 692, 430);
        g.fillStyle(0x2a1b12, 1);
        g.fillRect(20, 18, 652, 54);
        g.fillStyle(0xfffdf4, 1);
        g.fillRect(34, 30, 160, 30);
        g.fillRect(498, 30, 160, 30);
        g.fillStyle(0x2a1b12, 1);
        for (let i = 0; i < 4; i++) {
            g.fillRect(30, 350 + i * 18, 280, 5);
            g.fillRect(382, 350 + i * 18, 280, 5);
        }
    });
}

export class GatorGazette extends MinigameScene {
    constructor() {
        super('GatorGazette', {
            title: 'GATOR GAZETTE',
            bestKey: 'clubgator-gatorgazette-best',
            returnLandmarkId: 'library-west',
            returnLabel: 'BACK TO LIB WEST',
            seconds: 45,
            introLines: [
                'Extra! Extra! Read all about it!',
                'Is the UF headline TRUE or FALSE?',
                `Right = +${RIGHT_POINTS}, wrong = ${WRONG_POINTS}`,
                'Streaks earn bonus points',
                '',
                'Press A for TRUE, D for FALSE, or click'
            ]
        });
    }

    buildWorld() {
        ensureFallbackTextures(this);
        this.streak = 0;
        this.locked = false;
        this.queue = [];

        const { width, height } = this.scale;
        this.add.image(width / 2, height / 2, 'mg-newsroombackground')
            .setDisplaySize(width, height)
            .setDepth(0);

        this.card = this.add.container(width / 2, CARD_Y).setDepth(5);
        const paper = this.add.image(0, 0, 'mg-newspapercard');
        paper.setScale(CARD_DISPLAY_WIDTH / paper.width);
        this.cardHeight = paper.displayHeight;

        // the blank box on NewspaperCard.png is centered slightly right of and above the middle
        this.headlineText = this.add.text(
            paper.displayWidth * 0.017,
            -paper.displayHeight * 0.04,
            '',
            {
                fontFamily: 'Georgia, "Times New Roman", serif',
                fontSize: '30px',
                fontStyle: 'bold',
                color: '#2a1b12',
                align: 'center',
                wordWrap: { width: paper.displayWidth * 0.72 }
            }
        ).setOrigin(0.5);
        this.card.add([paper, this.headlineText]);
        this.card.setVisible(false);

        this.feedbackText = this.add.text(width / 2, CARD_Y + this.cardHeight / 2 + 34, '', {
            fontFamily: FONT,
            fontSize: '20px',
            color: '#ffffff',
            stroke: '#091338',
            strokeThickness: 6
        }).setOrigin(0.5).setDepth(15);

        this.trueButton = createPixelButton(this, width / 2 - 190, 690, 'TRUE (A)', {
            variant: 'blue',
            width: 280,
            height: 62,
            fontSize: 18,
            depth: 20,
            onClick: () => this.answer(true)
        });
        this.falseButton = createPixelButton(this, width / 2 + 190, 690, 'FALSE (D)', {
            variant: 'orange',
            width: 280,
            height: 62,
            fontSize: 18,
            depth: 20,
            onClick: () => this.answer(false)
        });

        this.input.keyboard.on('keydown-A', () => this.answer(true));
        this.input.keyboard.on('keydown-LEFT', () => this.answer(true));
        this.input.keyboard.on('keydown-D', () => this.answer(false));
        this.input.keyboard.on('keydown-RIGHT', () => this.answer(false));
    }

    onRoundStart() {
        this.queue = shuffled(HEADLINES);
        this.locked = false;
        this.showNextHeadline(false);
    }

    onRoundEnd() {
        this.card.setVisible(false);
        this.feedbackText.setText('');
    }

    nextHeadline() {
        if (this.queue.length === 0) this.queue = shuffled(HEADLINES);
        this.current = this.queue.pop();
        return this.current;
    }

    showNextHeadline(animate = true) {
        const headline = this.nextHeadline();
        this.headlineText.setText(headline.text);
        this.card.setVisible(true);
        this.card.setAlpha(1);
        this.card.setPosition(this.scale.width / 2, CARD_Y);
        if (animate) {
            this.card.setScale(0.85);
            this.tweens.add({
                targets: this.card,
                scale: 1,
                duration: 140,
                ease: 'Back.easeOut',
                onComplete: () => { this.locked = false; }
            });
        } else {
            this.card.setScale(1);
            this.locked = false;
        }
    }

    answer(choice) {
        if (!this.playing || this.locked) return;
        this.locked = true;

        const correct = choice === this.current.answer;
        const { width } = this.scale;

        if (correct) {
            this.streak += 1;
            const bonus = Math.min(MAX_STREAK_BONUS, (this.streak - 1) * STREAK_BONUS);
            const points = RIGHT_POINTS + bonus;
            this.addScore(points);
            this.feedbackText.setText(`CORRECT! +${points}`).setColor('#8fd36a');
        } else {
            this.streak = 0;
            this.addScore(WRONG_POINTS);
            this.feedbackText.setText(`NOPE! ${WRONG_POINTS}`).setColor('#ff6b6b');
            this.cameras.main.shake(160, 0.006);
        }

        const exitX = width / 2 + (choice ? -1 : 1) * 420;
        this.tweens.add({
            targets: this.card,
            x: exitX,
            alpha: 0,
            angle: (choice ? -1 : 1) * 8,
            duration: 160,
            ease: 'Quad.easeIn',
            onComplete: () => {
                this.card.setAngle(0);
                if (this.playing) this.showNextHeadline(true);
            }
        });
    }
}
