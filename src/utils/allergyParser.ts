import { ALLERGY_LIST } from "../types";

interface ParseResult {
  original: string;
  cleanName: string;
  allergyIds: number[];
  matchedAllergyIds: number[];
  matchedWords: string[];
  isMatch: boolean;
}

/**
 * Parses a dish name from NEIS API (e.g. "돈육불고기 (5.6.10.13)")
 * and checks for matching standard allergy IDs or custom text keywords.
 */
export function parseDishAllergy(
  rawDish: string,
  studentAllergies: number[] = [],
  customWords: string[] = []
): ParseResult {
  const original = rawDish.trim();
  
  // 1. Extract allergy codes inside parenthesis, e.g. "(5.6.10.13)"
  // Matches (number.number.number...) or (number)
  const parenRegex = /\(([\d.]+)\)/;
  const match = original.match(parenRegex);
  
  let allergyIds: number[] = [];
  let cleanName = original;
  
  if (match) {
    // Strip the parenthesis part from the clean name
    cleanName = original.replace(parenRegex, "").trim();
    
    const codesStr = match[1];
    allergyIds = codesStr
      .split(".")
      .map(numStr => parseInt(numStr, 10))
      .filter(num => !isNaN(num) && num >= 1 && num <= 19);
  }

  // 2. Check for standard allergy ID matches
  const matchedAllergyIds = allergyIds.filter(id => studentAllergies.includes(id));

  // 3. Check for custom allergy word matches (case-insensitive, substring)
  const matchedWords: string[] = [];
  const lowerDish = cleanName.toLowerCase();
  
  customWords.forEach(word => {
    const trimmedWord = word.trim().toLowerCase();
    if (trimmedWord && lowerDish.includes(trimmedWord)) {
      matchedWords.push(word.trim());
    }
  });

  const isMatch = matchedAllergyIds.length > 0 || matchedWords.length > 0;

  return {
    original,
    cleanName,
    allergyIds,
    matchedAllergyIds,
    matchedWords,
    isMatch
  };
}

/**
 * Formats a list of standard allergy numbers into their Korean names.
 */
export function getAllergyNamesByIds(ids: number[]): string[] {
  return ids
    .map(id => ALLERGY_LIST.find(a => a.id === id)?.name || "")
    .filter(name => name !== "");
}
