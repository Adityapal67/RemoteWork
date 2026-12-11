export function sseFrame(type, data, id) {
  let frame = '';
  if (id !== undefined) frame += `id: ${id}\n`;
  frame += `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`;
  return frame;
}

export function sseSend(res, type, data, id) {
  if (res.writableEnded || res.destroyed) return false;
  try {
    res.write(sseFrame(type, data, id));
    return true;
  } catch {
    return false;
  }
}

export function ssePing() {
  return ': ping\n\n';
}
