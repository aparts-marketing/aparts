// Public invoice details only. Never include credentials here.
export const shop = {
  name: import.meta.env.VITE_SHOP_NAME?.trim() || "APARTS Marketing",
  address: import.meta.env.VITE_SHOP_ADDRESS?.trim() || "",
  phone: import.meta.env.VITE_SHOP_PHONE?.trim() || "",
};
