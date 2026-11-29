import { doc, increment, runTransaction, updateDoc } from "firebase/firestore";
import { db } from "../firebase";

// Single shared wallet: both the React pages and the Phaser scenes read and write it.
let state = { uid: null, coins: 0, unlocked: [] };
const listeners = new Set();

function emit() {
  const snapshot = getWallet();
  listeners.forEach((listener) => listener(snapshot));
}

export function getWallet() {
  return { coins: state.coins, unlocked: [...state.unlocked] };
}

export function subscribeWallet(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function initWallet(uid, penguin) {
  const coins = Number.isInteger(penguin?.coins) && penguin.coins >= 0 ? penguin.coins : 0;
  const unlocked = Array.isArray(penguin?.unlocked)
    ? penguin.unlocked.filter((key) => typeof key === "string")
    : [];
  state = { uid, coins, unlocked };
  emit();
}

export function resetWallet() {
  state = { uid: null, coins: 0, unlocked: [] };
  emit();
}

export function itemKey(categoryId, itemId) {
  return `${categoryId}:${itemId}`;
}

export function isItemOwned(categoryId, item) {
  if (!item?.id || !item.price) return true;
  return state.unlocked.includes(itemKey(categoryId, item.id));
}

export async function earnCoins(amount) {
  const uid = state.uid;
  const gained = Math.floor(amount);
  if (!uid || !(gained > 0)) return 0;

  state.coins += gained;
  emit();

  try {
    await updateDoc(doc(db, "penguins", uid), { coins: increment(gained) });
  } catch (error) {
    console.warn("Couldn't save coins:", error);
    if (state.uid === uid) {
      state.coins = Math.max(0, state.coins - gained);
      emit();
    }
    return 0;
  }
  return gained;
}

export async function purchaseItem(categoryId, item) {
  const uid = state.uid;
  if (!uid) throw new Error("Log in before unlocking items.");
  if (isItemOwned(categoryId, item)) return getWallet();

  const key = itemKey(categoryId, item.id);
  const price = item.price;
  const ref = doc(db, "penguins", uid);

  const next = await runTransaction(db, async (transaction) => {
    const snap = await transaction.get(ref);
    if (!snap.exists()) throw new Error("Save your look first, then unlock items.");

    const data = snap.data();
    const coins = Number.isInteger(data.coins) ? data.coins : 0;
    const unlocked = Array.isArray(data.unlocked) ? data.unlocked : [];

    if (unlocked.includes(key)) return { coins, unlocked };
    if (coins < price) {
      const error = new Error("Not enough coins.");
      error.code = "insufficient-coins";
      throw error;
    }

    const updated = { coins: coins - price, unlocked: [...unlocked, key] };
    transaction.update(ref, updated);
    return updated;
  });

  if (state.uid === uid) {
    state = { uid, coins: next.coins, unlocked: next.unlocked };
    emit();
  }
  return getWallet();
}
