// Shared live state: the Socket.IO server instance and the latest presence snapshot.
// Route handlers and services can read this without importing the socket module (no cycles).

let ioInstance = null;
let liveSnapshot = { online: 0, pages: {} };
let chatOnline = false;

export function setIo(io) {
  ioInstance = io;
}

export function getIo() {
  return ioInstance;
}

export function setLiveSnapshot(snapshot) {
  liveSnapshot = snapshot || { online: 0, pages: {} };
}

export function getLiveSnapshot() {
  return liveSnapshot;
}

export function setChatOnline(value) {
  chatOnline = Boolean(value);
}

export function isChatOnline() {
  return chatOnline;
}

export function emitToAdmins(event, payload) {
  if (ioInstance) ioInstance.to('admins').emit(event, payload);
}
