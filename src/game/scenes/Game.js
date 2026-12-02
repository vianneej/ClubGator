import { Scene } from 'phaser';
import { getLandmarks } from "../../services/landmarkService";
import { campusLandmarks } from "../../data/landmarks";
import { createPixelButton, pinToScreen, playTransitionIn, playTransitionOut } from '../utils/pixelUi';
import { createCoinHud } from '../utils/coinHud';

// The campus is a side-scrolling world a few screens wide; the camera follows the gator.
const WORLD_WIDTH = 2650;
// How far the grass strip is lifted so the ground band takes up more of the screen.
const GRASS_RAISE = 110;
const GROUND_COLOR = 0x4cae3a;
const GROUND_SPECK_COLOR = 0x7ec850;
// Landmark dots (used only if a building PNG is missing) were laid out for a 1024-wide screen.
const DOT_X_SCALE = 3;

// Landmark art that stands on the grass instead of an orange dot, in rough campus order.
// art = visible bounds inside the PNG (px), img = full PNG size; sized by width or height (game px).
const BUILDINGS = {
    'football-stadium': {
        key: 'bld-stadium', x: 870, width: 260,
        art: { x: 129, y: 305, w: 996, h: 722 }, img: { w: 1254, h: 1254 }
    },
    'sports-arena': {
        key: 'bld-odome', x: 525, width: 290,
        art: { x: 32, y: 128, w: 1710, h: 673 }, img: { w: 1774, h: 887 }
    },
    'lake-alice': {
        key: 'bld-bathouse', x: 215, width: 190,
        art: { x: 127, y: 162, w: 1097, h: 891 }, img: { w: 1360, h: 1157 }
    },
    'library-west': {
        key: 'bld-libwest', x: 2362, width: 300,
        art: { x: 0, y: 0, w: 1539, h: 665 }, img: { w: 1539, h: 665 }
    },
    'plaza-of-the-americas': {
        key: 'bld-plaza', x: 2056, height: 270,
        art: { x: 302, y: 39, w: 710, h: 1113 }, img: { w: 1312, h: 1199 }
    },
    'marston-library': {
        key: 'bld-marston', x: 1600, width: 300,
        art: { x: 42, y: 167, w: 1452, h: 720 }, img: { w: 1536, h: 1024 }
    },
    'student-union': {
        key: 'bld-reitz', x: 1225, width: 310,
        art: { x: 122, y: 123, w: 1540, h: 635 }, img: { w: 1774, h: 887 }
    },
    'century-tower': {
        key: 'bld-tower', x: 1860, height: 200,
        art: { x: 439, y: 136, w: 379, h: 993 }, img: { w: 1254, h: 1254 }
    }
};

export class Game extends Scene
{
    constructor ()
    {
        super('Game');
    }

    createCampusBackdrop ()
    {
        const { width, height } = this.scale;
        this.cameras.main.setBackgroundColor(0x42d3f3);

        // Each screen-wide segment is mirrored from its neighbor so the seams line up.
        const segments = Math.ceil(WORLD_WIDTH / width);

        if (this.textures.exists('sky')) {
            for (let i = 0; i < segments; i++) {
                this.add.image(width * i + width / 2, height / 2, 'sky')
                    .setDisplaySize(width, height)
                    .setFlipX(i % 2 === 1)
                    .setDepth(0);
            }
        }

        if (this.textures.exists('grass')) {
            const bottomY = height - GRASS_RAISE;
            let grassDisplayHeight = 0;
            for (let i = 0; i < segments; i++) {
                const grass = this.add.image(width * i + width / 2, bottomY, 'grass')
                    .setOrigin(0.5, 1)
                    .setFlipX(i % 2 === 1)
                    .setDepth(1);
                const grassScale = width / grass.width;
                grass.setScale(grassScale);
                grassDisplayHeight = grass.height * grassScale;
            }
            this.grassTopY = bottomY - grassDisplayHeight + (470 / 540) * grassDisplayHeight;

            // ground fill under the raised strip, with a few specks to match the art
            this.add.rectangle(WORLD_WIDTH / 2, bottomY + GRASS_RAISE / 2, WORLD_WIDTH, GRASS_RAISE, GROUND_COLOR)
                .setDepth(1);
            for (let i = 0; i < Math.round(WORLD_WIDTH / 20); i++) {
                const sx = (i * 397 + 53) % WORLD_WIDTH;
                const sy = bottomY + 8 + ((i * 131 + 17) % (GRASS_RAISE - 14));
                this.add.rectangle(sx, sy, i % 3 === 0 ? 6 : 4, 2, GROUND_SPECK_COLOR).setDepth(1);
            }
        }
    }

    async create ()
    {
        this._isTransitioning = false;
        this.game.events.emit('chat-room-change', 'campus');
        this.createCampusBackdrop();
        this.createMapButton();
        createCoinHud(this, this.scale.width - 100, 40, 20);
        playTransitionIn(this);

        this.createGator();

        this.cameras.main.setBounds(0, 0, WORLD_WIDTH, this.scale.height);
        this.cameras.main.startFollow(this.gator, true, 0.12, 0.12);

const defaultInfoText = 'Click any UF landmark to explore campus in detail!';
        const infoText = this.add.text(512, 720, defaultInfoText, {
            fontFamily: 'Arial',
            fontSize: 16,
            color: '#cbd5e1',
            backgroundColor: '#0f172a',
            padding: { x: 12, y: 6 }
        }).setOrigin(0.5).setDepth(10).setScrollFactor(0);

        const localCoordsById = Object.fromEntries(
            campusLandmarks.map((item) => [item.id, { x: item.x, y: item.y }])
        );

        try {
            const landmarks = await getLandmarks();
            landmarks.forEach((place) => {
                const building = BUILDINGS[place.id];
                if (building && this.textures.exists(building.key)) {
                    this.createBuilding(place, building, infoText, defaultInfoText);
                    return;
                }

                const mapPos = localCoordsById[place.id] || { x: place.x, y: place.y };
                const pos = { x: mapPos.x * DOT_X_SCALE, y: mapPos.y };
                const marker = this.add.circle(pos.x, pos.y, 14, 0xf97316);
                marker.setStrokeStyle(3, 0xffffff);
                marker.setInteractive({ useHandCursor: true });
                marker.setDepth(5);
                this.add.text(pos.x, pos.y + 18, place.name, {
                    fontFamily: 'Arial',
                    fontSize: 12,
                    color: '#ffffff',
                    backgroundColor: '#000000aa',
                    padding: { x: 4, y: 2 }
                }).setOrigin(0.5, 0).setDepth(5);

                marker.on('pointerover', () => {
                    marker.setScale(1.3);
                    marker.setFillStyle(0x38bdf8);
                    infoText.setText(`${place.name}: ${place.description}`);
                    infoText.setStyle({ color: '#fde047' });
                });

                marker.on('pointerout', () => {
                    marker.setScale(1.0);
                    marker.setFillStyle(0xf97316);
                    infoText.setText(defaultInfoText);
                    infoText.setStyle({ color: '#cbd5e1' });
                });

                marker.on('pointerdown', () => {
                    infoText.setText(defaultInfoText);
                    infoText.setStyle({ color: '#cbd5e1' });
                    this.openLandmark(place);
                });
            });
        } catch (error) {
            console.error("Failed to load landmarks into Phaser scene:", error);
        }
    }

    openLandmark (place)
    {
        playTransitionOut(this, () => {
            this.scene.start('LoadingScene', {
                targetScene: 'LocationScene',
                targetData: { landmarkId: place.id },
                subtitle: place.name
            });
        });
    }

    createBuilding (place, building, infoText, defaultInfoText)
    {
        const { art, img } = building;
        const scale = building.width ? building.width / art.w : building.height / art.h;
        const artW = art.w * scale;
        const artH = art.h * scale;
        const baseY = (this.grassTopY ?? 650) + 20;

        const sprite = this.add.image(building.x, baseY, building.key)
            .setOrigin((art.x + art.w / 2) / img.w, (art.y + art.h) / img.h)
            .setScale(scale)
            .setDepth(4);

        const label = this.add.text(building.x, baseY - artH - 8, place.name, {
            fontFamily: 'Arial',
            fontSize: 12,
            color: '#ffffff',
            backgroundColor: '#000000aa',
            padding: { x: 4, y: 2 }
        }).setOrigin(0.5, 1).setDepth(5);

        // invisible hotspot over the visible art only, so empty PNG padding isn't clickable
        const hitbox = this.add.rectangle(building.x, baseY - artH / 2, artW, artH, 0xffffff, 0.001)
            .setInteractive({ useHandCursor: true })
            .setDepth(5);

        hitbox.on('pointerover', () => {
            sprite.setScale(scale * 1.04);
            label.setColor('#fde047');
            infoText.setText(`${place.name}: ${place.description}`);
            infoText.setStyle({ color: '#fde047' });
        });

        hitbox.on('pointerout', () => {
            sprite.setScale(scale);
            label.setColor('#ffffff');
            infoText.setText(defaultInfoText);
            infoText.setStyle({ color: '#cbd5e1' });
        });

        hitbox.on('pointerdown', () => {
            infoText.setText(defaultInfoText);
            infoText.setStyle({ color: '#cbd5e1' });
            this.openLandmark(place);
        });
    }

    createMapButton ()
    {
        pinToScreen(createPixelButton(this, 118, 40, 'CAMPUS MAP', {
            variant: 'blue',
            width: 186,
            height: 42,
            fontSize: 13,
            depth: 20,
            onClick: () => this.openCampusMap()
        }));
    }

    openCampusMap ()
    {
        if (this.mapPopup) {
            return;
        }

        const { width, height } = this.scale;
        this.mapPopup = this.add.container(0, 0).setDepth(100).setScrollFactor(0);
        this.mapZoom = 1;

        const backdrop = this.add.rectangle(width / 2, height / 2, width, height, 0x5cc2f2, 0.78)
            .setInteractive();
        const panel = this.add.rectangle(width / 2, height / 2, width - 20, height - 20, 0x5cc2f2)
            .setStrokeStyle(5, 0x0021A5);

        this.mapPopup.add([backdrop, panel]);

        // Add map image directly - full screen
        if (this.textures.exists('campus-map')) {
            this.mapImage = this.add.image(width / 2, height / 2, 'campus-map')
                .setOrigin(0.5)
                .setDisplaySize(width - 60, height - 80);
            this.mapPopup.add(this.mapImage);
        } else {
            const mapPlaceholder = this.add.rectangle(width / 2, height / 2, width - 60, height - 80, 0x5cc2f2)
                .setStrokeStyle(4, 0xf97316);
            const placeholderText = this.add.text(width / 2, height / 2,
                'Map image coming soon', {
                    fontFamily: 'Pixelify Sans, monospace',
                    fontSize: 20,
                    color: '#ffffff'
                }).setOrigin(0.5);
            this.mapPopup.add([mapPlaceholder, placeholderText]);
        }

        // Zoom controls - bottom left
        const zoomOutButton = createPixelButton(this, 60, height - 50, '−', {
            variant: 'blue',
            width: 42,
            height: 42,
            fontSize: 24,
            onClick: () => this.zoomMapOut()
        });
        const zoomInButton = createPixelButton(this, 110, height - 50, '+', {
            variant: 'blue',
            width: 42,
            height: 42,
            fontSize: 24,
            onClick: () => this.zoomMapIn()
        });

        // Close button - top right
        const closeButton = createPixelButton(this, width - 50, 50, 'X', {
            variant: 'orange',
            width: 42,
            height: 42,
            fontSize: 16,
            onClick: () => this.closeCampusMap()
        });
        this.mapPopup.add([zoomOutButton, zoomInButton, closeButton]);

        backdrop.on('pointerdown', (pointer, localX, localY, event) => {
            if (pointer && event) {
                event.stopPropagation();
            }
            this.closeCampusMap();
        });

        this.mapEscapeHandler = () => this.closeCampusMap();
        this.input.keyboard.on('keydown-ESC', this.mapEscapeHandler);
        pinToScreen(this.mapPopup);
    }

    updateMapImageScale ()
    {
        if (!this.mapImage) return;
        const { width, height } = this.scale;
        const baseWidth = width - 60;
        const baseHeight = height - 80;
        const newWidth = baseWidth * this.mapZoom;
        const newHeight = baseHeight * this.mapZoom;
        this.mapImage.setDisplaySize(newWidth, newHeight);
    }

    zoomMapIn ()
    {
        if (this.mapZoom < 3) {
            this.mapZoom += 0.2;
            this.updateMapImageScale();
        }
    }

    zoomMapOut ()
    {
        if (this.mapZoom > 0.5) {
            this.mapZoom -= 0.2;
            this.updateMapImageScale();
        }
    }


    closeCampusMap ()
    {
        if (!this.mapPopup) {
            return;
        }

        if (this.mapEscapeHandler) {
            this.input.keyboard.off('keydown-ESC', this.mapEscapeHandler);
            this.mapEscapeHandler = null;
        }
        this.mapImageContainer = null;
        this.mapImage = null;
        this.mapZoom = 1;
        this.mapPopup.destroy(true);
        this.mapPopup = null;
    }

    createGator ()
    {
        if (!this.anims.exists('gator-walk-left')) {
            this.anims.create({
                key: 'gator-walk-left',
                frames: [
                    { key: 'gator-left-1' },
                    { key: 'gator-left-2' }
                ],
                frameRate: 8,
                repeat: -1
            });
        }

        if (!this.anims.exists('gator-walk-right')) {
            this.anims.create({
                key: 'gator-walk-right',
                frames: [
                    { key: 'gator-right-1' },
                    { key: 'gator-right-2' }
                ],
                frameRate: 8,
                repeat: -1
            });
        }

        // walk on the grass in front of the buildings
        this.walkY = (this.grassTopY ?? 650) + 55;
        this.gator = this.add.sprite(WORLD_WIDTH / 2, this.walkY, 'gator-standing')
            .setOrigin(0.5, 1)
            .setScale(0.11)
            .setDepth(6);
        this.gatorDisplayWidth = this.gator.displayWidth;
        this.gatorDisplayHeight = this.gator.displayHeight;
        this.setGatorDisplaySize();

        this.gatorFacing = 'right';
        this.gatorIsWalking = false;

        this.gatorKeys = this.input.keyboard.addKeys({
            up: 'W',
            down: 'S',
            left: 'A',
            right: 'D',
            upArrow: 'UP',
            downArrow: 'DOWN',
            leftArrow: 'LEFT',
            rightArrow: 'RIGHT'
        });
    }

    setGatorDisplaySize ()
    {
        if (!this.gator) {
            return;
        }
        this.gator.setOrigin(0.5, 1);
        this.gator.setDisplaySize(this.gatorDisplayWidth, this.gatorDisplayHeight);
    }

    update (time, delta)
    {
        if (!this.gator || !this.gatorKeys || this.mapPopup) {
            return;
        }

        let dx = 0;
        if (this.gatorKeys.left.isDown || this.gatorKeys.leftArrow.isDown) {
            dx -= 1;
        }
        if (this.gatorKeys.right.isDown || this.gatorKeys.rightArrow.isDown) {
            dx += 1;
        }

        if (dx !== 0) {
            const speed = 260;
            this.gator.x += dx * speed * (delta / 1000);
            this.gator.y = this.walkY;

            const halfWidth = (this.gator.displayWidth / 2);
            this.gator.x = Math.max(halfWidth, Math.min(WORLD_WIDTH - halfWidth, this.gator.x));

            if (dx < 0) {
                this.gatorFacing = 'left';
            } else if (dx > 0) {
                this.gatorFacing = 'right';
            }

            const animationKey = this.gatorFacing === 'left'
                ? 'gator-walk-left'
                : 'gator-walk-right';
            if (!this.gator.anims.isPlaying || this.gator.anims.currentAnim?.key !== animationKey) {
                this.gator.play(animationKey);
            }
            this.setGatorDisplaySize();
            this.gatorIsWalking = true;
        } else if (this.gatorIsWalking) {
            this.gator.anims.stop();
            this.gator.setTexture('gator-standing');
            this.setGatorDisplaySize();
            this.gatorIsWalking = false;
        }
    }
}