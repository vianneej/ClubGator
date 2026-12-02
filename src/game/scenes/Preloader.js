import { Scene } from 'phaser';
import { buildLoadingBackdrop, playTransitionOut } from '../utils/pixelUi';
import grassImg from '../../assets/grass_2d_strip_clean.png';
import skyImg from '../../assets/sky_background.png';
import gatorStandingImg from '../../assets/GatorStanding.png';
import gatorLeft1Img from '../../assets/GatorLeft1.png';
import gatorLeft2Img from '../../assets/GatorLeft2.png';
import gatorRight1Img from '../../assets/GatorRight1.png';
import gatorRight2Img from '../../assets/GatorRight2.png';
import reitzUnionImg from '../../assets/reitz_union_pixel.jpg';
import centuryTowerImg from '../../assets/century_tower_pixel.jpg';
import libraryWestImg from '../../assets/library_west_pixel.jpg';
import plazaAmericasImg from '../../assets/plaza_americas_pixel.jpg';
import marstonLibraryImg from '../../assets/marston_library_pixel.jpg';
import lakeAliceImg from '../../assets/lake_alice_pixel.jpg';
import footballStadiumImg from '../../assets/football_stadium_pixel.jpg';
import sportsArenaImg from '../../assets/sports_arena_pixel.jpg';
import GlassesImg from '../../assets/Glasses.png';
import SunglassesImg from '../../assets/Sunglasses.png';
import WizardHatImg from '../../assets/WizardHat.png';
import BeanieImg from '../../assets/Beanie.png';
import BaseballCapImg from '../../assets/BaseballCap.png';
import CrownImg from '../../assets/Crown.png';
import MonocleImg from '../../assets/Monocle.png';
import BowImg from '../../assets/Bow.png';
import batHouseImg from '../../assets/BatHouse.png';
import stadiumImg from '../../assets/BenGriffinStadium.png';
import centuryTowerBuildingImg from '../../assets/CenturyTower.png';
import oDomeImg from '../../assets/OconnelCenter.png';
import libWestImg from '../../assets/LibWest.png';
import marstonImg from '../../assets/Marston.png';
import plazaImg from '../../assets/PlazaOfAmericas.png';
import reitzImg from '../../assets/ReitzUnion.png';
import campusMapImg from '../../assets/MAP.png';

// Minigame art is optional: any PNG dropped in src/assets/minigame loads as "mg-<lowercase filename>".
const minigameImages = import.meta.glob('../../assets/minigame/*.png', {
    eager: true,
    query: '?url',
    import: 'default'
});

export class Preloader extends Scene
{
    constructor ()
    {
        super('Preloader');
    }

    init ()
    {
        this._isTransitioning = false;
        this._startedAt = Date.now();
        const { updateProgress } = buildLoadingBackdrop(this, {
            subtitle: 'Entering Campus',
            showBar: true
        });

        this.load.on('progress', (progress) => {
            updateProgress(progress);
        });
    }

    preload ()
    {
        this.load.setPath('assets');
        this.load.image('logo', 'logo.png');

        // Absolute Vite URLs — clear path so it is not prefixed with "assets/"
        this.load.setPath('');
        this.load.image('sky', skyImg);
        this.load.image('grass', grassImg);
        this.load.image('gator-standing', gatorStandingImg);
        this.load.image('gator-left-1', gatorLeft1Img);
        this.load.image('gator-left-2', gatorLeft2Img);
        this.load.image('gator-right-1', gatorRight1Img);
        this.load.image('gator-right-2', gatorRight2Img);
        this.load.image('reitz-union', reitzUnionImg);
        this.load.image('century-tower', centuryTowerImg);
        this.load.image('library-west', libraryWestImg);
        this.load.image('plaza-americas', plazaAmericasImg);
        this.load.image('marston-library', marstonLibraryImg);
        this.load.image('lake-alice', lakeAliceImg);
        this.load.image('football-stadium', footballStadiumImg);
        this.load.image('sports-arena', sportsArenaImg);

        // Load accessory images
        this.load.image('Glasses', GlassesImg);
        this.load.image('Sunglasses', SunglassesImg);
        this.load.image('WizardHat', WizardHatImg);
        this.load.image('Beanie', BeanieImg);
        this.load.image('BaseballCap', BaseballCapImg);
        this.load.image('Crown', CrownImg);
        this.load.image('Monocle', MonocleImg);
        this.load.image('Bow', BowImg);

        // Campus map buildings that stand on the grass
        this.load.image('bld-bathouse', batHouseImg);
        this.load.image('bld-stadium', stadiumImg);
        this.load.image('bld-tower', centuryTowerBuildingImg);
        this.load.image('bld-odome', oDomeImg);
        this.load.image('bld-libwest', libWestImg);
        this.load.image('bld-marston', marstonImg);
        this.load.image('bld-plaza', plazaImg);
        this.load.image('bld-reitz', reitzImg);

        this.load.image('campus-map', campusMapImg);

        Object.entries(minigameImages).forEach(([path, url]) => {
            const name = path.split('/').pop().replace(/\.png$/i, '').toLowerCase();
            this.load.image(`mg-${name}`, url);
        });
    }

    create ()
    {
        const elapsed = Date.now() - (this._startedAt || Date.now());
        // keep total preloading time (including exit transition) under 4s max
        const remainingDelay = Math.max(0, Math.min(650, 3350 - elapsed));

        this.time.delayedCall(remainingDelay, () => {
            playTransitionOut(this, () => {
                this.scene.start('Game');
            });
        });
    }
}
