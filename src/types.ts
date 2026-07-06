export interface School {
  officeCode: string;
  officeName: string;
  schoolCode: string;
  schoolName: string;
  schoolKind: string;
  address: string;
}

export interface Meal {
  mealCode: string; // 1: Breakfast, 2: Lunch, 3: Dinner
  mealName: string;
  date: string; // YYYYMMDD
  dishHtml: string;
  originInfo: string;
  calorieInfo: string;
  nutritionInfo: string;
}

export interface Student {
  id: string;
  name: string;
  grade: string;
  classNumber: string;
  allergies: number[]; // List of allergy IDs (1-19)
  notes: string;
}

export interface AllergyInfo {
  id: number;
  name: string;
  english: string;
}

export const ALLERGY_LIST: AllergyInfo[] = [
  { id: 1, name: "난류", english: "Egg" },
  { id: 2, name: "우유", english: "Milk" },
  { id: 3, name: "메밀", english: "Buckwheat" },
  { id: 4, name: "땅콩", english: "Peanut" },
  { id: 5, name: "대두", english: "Soybean" },
  { id: 6, name: "밀", english: "Wheat" },
  { id: 7, name: "고등어", english: "Mackerel" },
  { id: 8, name: "게", english: "Crab" },
  { id: 9, name: "새우", english: "Shrimp" },
  { id: 10, name: "돼지고기", english: "Pork" },
  { id: 11, name: "복숭아", english: "Peach" },
  { id: 12, name: "토마토", english: "Tomato" },
  { id: 13, name: "아황산류", english: "Sulfites" },
  { id: 14, name: "호두", english: "Walnut" },
  { id: 15, name: "닭고기", english: "Chicken" },
  { id: 16, name: "쇠고기", english: "Beef" },
  { id: 17, name: "오징어", english: "Squid" },
  { id: 18, name: "조개류(굴, 전복, 홍합 포함)", english: "Shellfish" },
  { id: 19, name: "잣", english: "Pine Nut" }
];
