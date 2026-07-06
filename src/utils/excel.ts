import * as XLSX from "xlsx";
import { Student, ALLERGY_LIST } from "../types";

/**
 * Downloads a highly polished, two-sheet Excel file as a template for uploading student lists.
 * - Sheet 1: Student List Upload (with pre-filled example rows)
 * - Sheet 2: Allergy Reference Guide (explaining allergy codes 1 to 19)
 */
export function downloadAllergyExcelTemplate() {
  const wb = XLSX.utils.book_new();

  // Sheet 1 Data (Student list with guidelines)
  const templateRows = [
    {
      "이름*": "김철수",
      "학년": "3",
      "반": "2",
      "알러지번호목록(쉼표로 구분)": "1, 2, 10",
      "메모(단어 또는 알러지 설명)": "난류(계란)와 우유에 심한 반응 있음, 돈육 불고기 제한 필요"
    },
    {
      "이름*": "이영희",
      "학년": "5",
      "반": "1",
      "알러지번호목록(쉼표로 구분)": "5, 12",
      "메모(단어 또는 알러지 설명)": "대두(두부/콩류) 및 토마토 주의"
    },
    {
      "이름*": "박민준",
      "학년": "1",
      "반": "4",
      "알러지번호목록(쉼표로 구분)": "",
      "메모(단어 또는 알러지 설명)": "특이 알러지 없음"
    }
  ];

  const wsStudents = XLSX.utils.json_to_sheet(templateRows);

  // Set column widths for better readability
  wsStudents["!cols"] = [
    { wch: 15 }, // 이름*
    { wch: 10 }, // 학년
    { wch: 10 }, // 반
    { wch: 25 }, // 알러지번호목록
    { wch: 50 }  // 메모
  ];

  XLSX.utils.book_append_sheet(wb, wsStudents, "학생_명단_업로드");

  // Sheet 2 Data (Allergy List Reference Guide)
  const allergyGuideRows = ALLERGY_LIST.map((item) => ({
    "알러지 번호": item.id,
    "식품명 (한글)": item.name,
    "식품명 (영문)": item.english,
    "비고 (메뉴 기재 예시)": `(${item.id})`
  }));

  const wsGuide = XLSX.utils.json_to_sheet(allergyGuideRows);
  
  wsGuide["!cols"] = [
    { wch: 15 }, // 알러지 번호
    { wch: 30 }, // 식품명 (한글)
    { wch: 20 }, // 식품명 (영문)
    { wch: 25 }  // 비고
  ];

  XLSX.utils.book_append_sheet(wb, wsGuide, "알러지_번호_안내");

  // Save/Download the workbook
  XLSX.writeFile(wb, "학교급식_학생알러지_등록양식.xlsx");
}

/**
 * Parses an uploaded Excel or CSV file containing student information.
 * Supports smart headers and flexible spacing/comma separation of allergy numbers.
 */
export function parseStudentExcel(file: File): Promise<Student[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = e.target?.result;
        if (!data) throw new Error("파일 내용을 읽을 수 없습니다.");
        
        const workbook = XLSX.read(data, { type: "binary" });
        
        // Find student upload sheet (prefers sheet 1 or sheet with "학생" in name)
        const sheetName = workbook.SheetNames.find(name => name.includes("학생")) || workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const json: any[] = XLSX.utils.sheet_to_json(sheet);
        
        const students: Student[] = json.map((row: any, index) => {
          // Normalize column headers to support variations
          const name = row["이름*"] || row["이름"] || row["name"] || row["학생명"] || "";
          const grade = String(row["학년"] || row["grade"] || "");
          const classNum = String(row["반"] || row["class"] || "");
          const allergyStr = String(
            row["알러지번호목록(쉼표로 구분)"] || 
            row["알러지번호목록"] || 
            row["알러지번호"] || 
            row["알러지"] || 
            row["allergies"] || 
            ""
          );
          const notes = row["메모(단어 또는 알러지 설명)"] || row["메모"] || row["notes"] || row["설명"] || "";
          
          // Parse allergies: e.g. "1, 2, 10" -> [1, 2, 10]
          const allergies: number[] = [];
          if (allergyStr && allergyStr !== "undefined" && allergyStr.trim() !== "") {
            // Split by commas, dots, slashes or spaces
            const split = allergyStr.split(/[\s,./]+/);
            split.forEach(s => {
              const num = parseInt(s.trim(), 10);
              if (!isNaN(num) && num >= 1 && num <= 19) {
                // Deduplicate
                if (!allergies.includes(num)) {
                  allergies.push(num);
                }
              }
            });
          }
          
          return {
            id: `student_${Date.now()}_${index}_${Math.random().toString(36).substr(2, 5)}`,
            name: String(name).trim(),
            grade: String(grade).trim(),
            classNumber: String(classNum).trim(),
            allergies,
            notes: String(notes).trim()
          };
        }).filter(s => s.name !== "" && s.name !== "undefined"); // Skip empty rows or header rows
        
        resolve(students);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = (err) => reject(err);
    reader.readAsBinaryString(file);
  });
}
