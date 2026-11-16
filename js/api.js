// Player accounts, scores and leaderboard.
// Uses Firebase Firestore when it is reachable; otherwise falls back to
// localStorage so the game is always playable (offline mode).

const firebaseConfig = {
  apiKey: "AIzaSyDnMxgEnR2YYDmnuMMhhltvoC3rNYaSlS8",
  authDomain: "livangame-2333b.firebaseapp.com",
  projectId: "livangame-2333b",
  storageBucket: "livangame-2333b.appspot.com",
  messagingSenderId: "556982217572",
  appId: "1:556982217572:web:739acd58222c0ef3042871",
  measurementId: "G-2MR1PD2YMD",
};

const FB = "https://www.gstatic.com/firebasejs/11.0.2/";
const LOCAL_KEY = "bahman.localPlayer";

let fs = null; // Firestore module functions
let db = null;

// Add ?offline to the URL to test the game without touching the real database.
const FORCE_OFFLINE = new URLSearchParams(location.search).has("offline");

async function connect() {
  if (db) return true;
  if (FORCE_OFFLINE) return false;
  try {
    const [{ initializeApp }, firestore] = await Promise.all([
      import(FB + "firebase-app.js"),
      import(FB + "firebase-firestore.js"),
    ]);
    fs = firestore;
    db = fs.getFirestore(initializeApp(firebaseConfig));
    return true;
  } catch (err) {
    console.warn("Firebase unavailable, playing offline:", err);
    return false;
  }
}

function withTimeout(promise, ms = 8000) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms)),
  ]);
}

function readLocal() {
  try { return JSON.parse(localStorage.getItem(LOCAL_KEY)) || null; } catch { return null; }
}
function writeLocal(p) {
  try { localStorage.setItem(LOCAL_KEY, JSON.stringify(p)); } catch { /* ignore */ }
}

function localPlayer(name, phone) {
  const saved = readLocal();
  const same = saved && saved.name === name && saved.phone === phone;
  const p = same ? saved : { name, phone, highscore: 0, best: 0 };
  p.offline = true;
  writeLocal(p);
  return p;
}

export async function getOrCreatePlayer(name, phone) {
  if (!(await connect())) return localPlayer(name, phone);
  try {
    const { collection, query, where, getDocs, addDoc, limit } = fs;
    const playersRef = collection(db, "players");
    const q = query(playersRef, where("name", "==", name), where("phone", "==", phone), limit(1));
    const snap = await withTimeout(getDocs(q));
    if (!snap.empty) {
      const d = snap.docs[0];
      const data = d.data();
      return { id: d.id, name, phone, highscore: data.highscore || 0, best: data.best || 0 };
    }
    const ref = await withTimeout(addDoc(playersRef, { name, phone, highscore: 0, best: 0, games: 0 }));
    return { id: ref.id, name, phone, highscore: 0, best: 0 };
  } catch (err) {
    console.warn("Could not reach the leaderboard, playing offline:", err);
    return localPlayer(name, phone);
  }
}

// Adds this run's score to the player's total ("highscore" field, used by the
// leaderboard and prizes) and updates their single-run best.
export async function submitScore(player, score) {
  player.highscore = (player.highscore || 0) + score;
  const isRecord = score > (player.best || 0);
  if (isRecord) player.best = score;

  if (player.offline || !player.id) {
    writeLocal(player);
    return { isRecord, total: player.highscore };
  }
  try {
    const { doc, updateDoc, increment } = fs;
    const update = { highscore: increment(score), games: increment(1) };
    if (isRecord) update.best = score;
    await withTimeout(updateDoc(doc(db, "players", player.id), update));
  } catch (err) {
    console.error("Error saving score:", err);
  }
  return { isRecord, total: player.highscore };
}

export async function fetchTopPlayers(count = 10) {
  if (!(await connect())) return null;
  try {
    const { collection, query, orderBy, limit, getDocs } = fs;
    const q = query(collection(db, "players"), orderBy("highscore", "desc"), limit(count));
    const snap = await withTimeout(getDocs(q));
    return snap.docs.map((d) => ({ id: d.id, name: d.data().name, highscore: d.data().highscore || 0 }));
  } catch (err) {
    console.error("Error fetching leaderboard:", err);
    return null;
  }
}
