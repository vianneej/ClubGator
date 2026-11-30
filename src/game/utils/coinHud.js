import { getWallet, subscribeWallet } from '../../services/walletService';
import { pinToScreen } from './pixelUi';

const FONT = '"Press Start 2P", "Pixelify Sans", monospace';

// Coin counter shown in the corner of a Phaser scene; stays in sync with the wallet.
export function createCoinHud(scene, x, y, depth = 30) {
    const container = scene.add.container(x, y).setDepth(depth).setScrollFactor(0);

    const frame = scene.add.rectangle(0, 0, 160, 42, 0x091338, 0.88)
        .setStrokeStyle(3, 0xffd23f);

    let icon;
    if (scene.textures.exists('mg-goldcoin')) {
        icon = scene.add.image(-58, 0, 'mg-goldcoin');
        icon.setScale(40 / Math.max(icon.width, icon.height));
    } else {
        icon = scene.add.circle(-58, 0, 13, 0xffd23f).setStrokeStyle(3, 0xb8860b);
    }

    const text = scene.add.text(-34, 1, String(getWallet().coins), {
        fontFamily: FONT,
        fontSize: '16px',
        color: '#ffd23f'
    }).setOrigin(0, 0.5);

    container.add([frame, icon, text]);
    pinToScreen(container);

    const unsubscribe = subscribeWallet(({ coins }) => {
        if (!container.active) return;
        text.setText(String(coins));
        scene.tweens.add({
            targets: container,
            scale: 1.12,
            duration: 90,
            yoyo: true
        });
    });
    scene.events.once('shutdown', unsubscribe);
    scene.events.once('destroy', unsubscribe);

    return container;
}
