// What people decided after looking at the map, the LiDAR and the aerial photo.

/**
 * Outlines without a building: the LiDAR of 2024 finds no roof and the aerial photo of 2025 shows
 * only ground, a yard or paving. The human agreed on 2027-01-01. To bring one back, remove its line.
 */
export const NO_BUILDING = new Set([
  "b-196,-188", // street
  "b-4,54", // yard
  "b-62,163", // paving
  "b-79,-190", // yard
  "b115,68", // paving
  "b207,122", // open ground
  "b32,-194", // ground
  "b55,-100", // ground
]);

/**
 * Roofs that `npm run missing` finds, and that the aerial photo of 2025 shows clearly. Checked one
 * by one on 2027-01-01. All have at least 30 square metres.
 */
export const IS_BUILDING = new Set([
  "m-41,-34", "m-146,-201", // not clear on the photo, but the human knows them
  "m-143,-206", "m28,113", "m22,-101", "m134,101", "m-100,-12", "m-81,171", "m-240,-226",
  "m0,188", "m-8,-49", "m-150,-161", "m49,-112", "m-70,-24", "m18,69", "m-241,-235", "m-147,-9",
  "m-25,-130", "m-194,-2", "m100,100", "m35,15", "m-51,-87", "m54,31", "m-11,54", "m-91,-96",
  "m-139,-189", "m-117,-136", "m-45,84", "m-106,-4", "m47,50", "m-24,-103", "m-9,131", "m-53,15",
  "m81,10", "m46,2", "m-112,-122", "m-17,184", "m-174,-155", "m-24,-45", "m-9,79",
]);

/** Not clear on the photo. The human looked on 2027-01-01 and left them out. */
export const LEFT_OUT = new Set([
  "m-35,151", // strip between a house and trees
  "m45,129", // yard
]);

/** Found by the same tool, but the infrared of the aerial photo shows plants: trees and hedges. */
export const IS_PLANT = new Set([
  "m-24,140", "m56,223", "m-132,97", "m-135,-171", "m-154,87", "m-181,190", "m159,13",
  "m-120,224", "m-240,85", "m162,113", "m80,191", "m-216,-126", "m153,83", "m-47,70", "m-61,76",
  "m172,63", "m82,184", "m-107,54", "m97,188", "m-121,-80", "m-168,201", "m-2,-11", "m-46,3",
  "m61,186", "m-121,232", "m-24,218", "m-67,-47", "m107,-50", "m172,114", "m72,201", "m-127,241",
  "m-130,59", "m-135,-179", "m-48,75", "m-56,78", "m-109,48", "m-126,118", "m-159,-186",
  "m-165,-127", "m-182,249", "m-208,-35", "m-216,-33", "m-22,147", "m15,-142", "m164,66",
  "m238,-193", "m-104,47", "m-109,180", "m-181,-83", "m-202,67", "m-202,74", "m-58,58",
  "m12,-146", "m57,248", "m77,208", "m98,37", "m-18,-191",
]);

/**
 * Garden walls: thin lines in the LiDAR of 2024, at least 4 m long and next to a street, that also
 * look like walls on the aerial photo of 2025. From x, z to x, z. The human saw them on a map on
 * 2027-01-01 and agreed. Six more were not clear and are left out. So are parked cars and hedges.
 */
export const GARDEN_WALLS: readonly (readonly [x1: number, z1: number, x2: number, z2: number])[] = [
  [-120.2, 105.2, -103.3, 132.4],
  [-199.5, -90.4, -191.8, -65.6],
  [-182.3, -26.9, -179.9, -8],
  [246.8, 227.5, 236.7, 242.1],
  [-198.2, -138.2, -202.3, -123.8],
  [-33.7, -75.9, -26.7, -64.4],
  [-196.8, -252.8, -204.6, -243.1],
  [-58.6, -82.8, -61.1, -73.1],
  [-186.9, 47.6, -196.4, 50.8],
  [-120.3, -12.9, -127.5, -7.6],
  [209.8, 198.7, 204.6, 206.1],
  [-182.7, -37.6, -182.7, -29],
  [-78.1, -100, -71.1, -95.1],
  [-82, -94.7, -74.1, -91.3],
  [123.2, 141.1, 128.9, 146],
  [115, 133.1, 119.8, 138.3],
  [-49, -156.9, -56, -156.2],
  [166.9, 158.5, 162.1, 162.9],
  [-11.3, -28.9, -26.6, -24.3],
  [-179.9, -4.8, -176.8, 10.4],
  [-118.7, -115.6, -105.9, -111.2],
  [-9.1, -68, -19, -66.2],
  [34, 150, 33.5, 157.5],
  [-132.1, -129.2, -129.6, -123.1],
  [-151.2, -0.5, -156.3, 1.6],
  [-177.4, 9.8, -172.5, 10.7],
  [-170, -152.7, -165.5, -152.3],
];
