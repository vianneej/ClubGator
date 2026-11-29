import { Scene } from 'phaser';
import { getLandmarkById } from '../../services/landmarkService';
import { createPixelButton, playTransitionIn, playTransitionOut } from '../utils/pixelUi';
import { createCoinHud } from '../utils/coinHud';

export class LocationScene extends Scene {
    constructor() {
        super('LocationScene');
    }

    init(data) {
        this.landmarkId = data?.landmarkId || 'century-tower';
    }

    async create() {
        this._isTransitioning = false;
        this.game.events.emit('chat-room-change', `location:${this.landmarkId}`);
        const { width, height } = this.scale;
        playTransitionIn(this);

        // Fetch location details
        let landmarkData = null;
        try {
            landmarkData = await getLandmarkById(this.landmarkId);
        } catch (err) {
            console.warn('Error fetching landmark data:', err);
        }

        const backgroundKey = landmarkData?.background;
        if (backgroundKey && this.textures.exists(backgroundKey)) {
            this.add.image(width / 2, height / 2, backgroundKey)
                .setDisplaySize(width, height)
                .setDepth(0);
        } else {
            this.add.rectangle(width / 2, height / 2, width, height, 0x5cc2f2).setDepth(0);
        }

        // Custom name override map
        const NAME_MAP = {
            'football-stadium': 'THE SWAMP',
            'sports-arena': "O'DOME",
            'library-west': 'LIB WEST',
            'marston-library': 'MARSTON',
            'student-union': 'REITZ UNION',
            'century-tower': 'CENTURY TOWER',
            'plaza-of-the-americas': 'PLAZA OF THE AMERICAS',
            'lake-alice': 'LAKE ALICE'
        };

        const rawName = landmarkData?.name || this.landmarkId;
        const displayName = (NAME_MAP[this.landmarkId] || NAME_MAP[rawName.toLowerCase()] || rawName).toUpperCase();

        // 1. Header Title
        this.add.text(width / 2, 70, displayName, {
            fontFamily: 'Pixelify Sans, sans-serif',
            fontSize: '32px',
            color: '#ffffff',
            backgroundColor: 'rgba(30, 41, 59, 0.85)',
            padding: { x: 20, y: 8 }
        }).setOrigin(0.5).setDepth(10);

        // 2. Back to Map Button
        createPixelButton(this, 116, 46, 'BACK', {
            variant: 'blue',
            width: 136,
            height: 42,
            fontSize: 14,
            depth: 10,
            onClick: () => {
                playTransitionOut(this, () => {
                    this.scene.start('LoadingScene', {
                        targetScene: 'Game',
                        subtitle: 'Campus'
                    });
                });
            }
        });

        createCoinHud(this, width - 100, 46, 10);

        // 3. Dialogue / Info Popup Box at bottom
        this.dialogueBox = this.add.text(width / 2, height - 70, 'Click any interactable object to inspect it!', {
            fontFamily: 'Pixelify Sans, sans-serif',
            fontSize: '20px',
            color: '#ffffff',
            backgroundColor: 'rgba(15, 23, 42, 0.9)',
            padding: { x: 24, y: 12 },
            align: 'center',
            wordWrap: { width: width - 160 }
        }).setOrigin(0.5).setDepth(10);

        // 4. Render Interactables
        const interactables = landmarkData?.interactables || [];
        interactables.forEach((item) => {
            if (item.type === 'minigame') {
                this.createMinigameItem(item);
                return;
            }

            // Invisible clickable hotspot so the background artwork shows cleanly
            const itemBox = this.add.rectangle(item.x, item.y, 90, 90, 0xffffff, 0.001)
                .setInteractive({ useHandCursor: true })
                .setDepth(5);

            const label = this.add.text(item.x, item.y - 48, item.label, {
                fontFamily: 'Pixelify Sans, sans-serif',
                fontSize: '16px',
                color: '#ffffff',
                backgroundColor: '#0021A5',
                padding: { x: 8, y: 4 }
            }).setOrigin(0.5).setDepth(5);

            // Hover effects: highlight label + show subtle outline around clickable area
            itemBox.on('pointerover', () => {
                itemBox.setStrokeStyle(2, 0xfde047);
                label.setStyle({ color: '#fde047' });
                this.dialogueBox.setText(`Inspect: ${item.label}`);
                this.dialogueBox.setStyle({ color: '#38bdf8' });
            });

            itemBox.on('pointerout', () => {
                itemBox.setStrokeStyle(0);
                label.setStyle({ color: '#ffffff' });
            });

            // Click: Print message into dialogue box instead of alert()
            itemBox.on('pointerdown', () => {
                this.dialogueBox.setText(`${item.message || 'Nothing special here.'}`);
                this.dialogueBox.setStyle({ color: '#fde047' });
            });
        });
    }

    createMinigameItem(item) {
        const hasArt = Boolean(item.art) && this.textures.exists(item.art);
        const artHeight = item.artHeight || 140;
        let box;

        if (hasArt) {
            box = this.add.image(item.x, item.y + artHeight / 2, item.art)
                .setOrigin(0.5, 1)
                .setDepth(5);
            box.setScale(artHeight / box.height);
        } else {
            box = this.add.rectangle(item.x, item.y, 84, 84, 0x0021a5)
                .setStrokeStyle(4, 0xf37021)
                .setDepth(5);
            this.add.text(item.x, item.y, 'PLAY', {
                fontFamily: '"Press Start 2P", "Pixelify Sans", monospace',
                fontSize: '14px',
                color: '#ffffff'
            }).setOrigin(0.5).setDepth(6);
        }
        box.setInteractive({ useHandCursor: true });

        const labelY = hasArt ? box.y - box.displayHeight - 14 : item.y - 56;
        this.add.text(item.x, labelY, item.label, {
            fontFamily: 'Pixelify Sans, sans-serif',
            fontSize: '16px',
            color: '#ffffff',
            backgroundColor: '#f37021',
            padding: { x: 8, y: 4 }
        }).setOrigin(0.5).setDepth(5);

        box.on('pointerover', () => {
            this.dialogueBox.setText(item.message);
            this.dialogueBox.setStyle({ color: '#fb923c' });
            if (hasArt) box.setTint(0xffe9c7);
            else box.setFillStyle(0x1238cc);
        });

        box.on('pointerout', () => {
            if (hasArt) box.clearTint();
            else box.setFillStyle(0x0021a5);
        });

        box.on('pointerdown', () => {
            playTransitionOut(this, () => {
                this.scene.start(item.game);
            });
        });
    }
}