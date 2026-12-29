export function deviceId(userId: string) {
  const key = "aparts.cloud.device." + userId;
  const id = localStorage.getItem(key) ?? crypto.randomUUID();
  localStorage.setItem(key, id);
  return id;
}
