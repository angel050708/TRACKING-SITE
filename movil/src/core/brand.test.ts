import { expect, it } from "vitest";
import { brandHelp } from "./brand";

it.each([
  ["samsung", "samsung", "Samsung"],
  ["POCO", "Xiaomi", "Xiaomi, Redmi y POCO"],
  ["HONOR", "HONOR", "Huawei y Honor"],
  ["OnePlus", "OnePlus", "Oppo, Realme y OnePlus"],
  ["vivo", "vivo", "Vivo"],
  ["Infinix", "INFINIX MOBILITY LIMITED", "Tecno e Infinix"],
  ["motorola", "motorola", "Motorola"],
  ["Nokia", "HMD Global", "tu teléfono"],
  [null, null, "tu teléfono"],
])("finds the help for %s made by %s", (brand, manufacturer, name) => {
  expect(brandHelp(brand, manufacturer).name).toBe(name);
});
