export function parseRequestDetail(detail) {
  try {
    return JSON.parse(detail);
  } catch {
    return { raw: String(detail || '') };
  }
}

export function mapRequestRow(row) {
  return { ...row, detail: parseRequestDetail(row.detail) };
}
