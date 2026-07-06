import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";

// Load environment variables
dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Helper to append API key to NEIS URL if available
function getNeisUrl(baseUrl: string, queryParams: Record<string, string>): string {
  const url = new URL(baseUrl);
  const key = queryParams.customKey || process.env.NEIS_API_KEY || "";
  
  // Set default query parameters
  url.searchParams.set("Type", "json");
  if (key) {
    url.searchParams.set("KEY", key);
  }
  
  // Set user-defined query parameters
  Object.entries(queryParams).forEach(([k, v]) => {
    if (k !== "customKey") {
      url.searchParams.set(k, v);
    }
  });
  
  return url.toString();
}

// 1. School Search Proxy Endpoint
app.get("/api/search-school", async (req, res) => {
  const schoolName = req.query.name as string;
  const customKey = req.query.customKey as string || "";
  if (!schoolName || schoolName.trim() === "") {
    return res.status(400).json({ error: "학교 이름을 입력해주세요." });
  }

  try {
    const targetUrl = getNeisUrl("https://open.neis.go.kr/hub/schoolInfo", {
      pIndex: "1",
      pSize: "100",
      SCHUL_NM: schoolName.trim(),
      customKey,
    });

    const response = await fetch(targetUrl);
    if (!response.ok) {
      throw new Error(`NEIS API responded with status: ${response.status}`);
    }

    const data = await response.json();
    
    // Check if NEIS returned an error/empty message in JSON format
    if (data.RESULT && data.RESULT.CODE !== "INFO-000") {
      return res.json({ schools: [], message: data.RESULT.MESSAGE });
    }
    
    if (data.schoolInfo && data.schoolInfo[1] && data.schoolInfo[1].row) {
      const schools = data.schoolInfo[1].row.map((item: any) => ({
        officeCode: item.ATPT_OFCDC_SC_CODE,
        officeName: item.ATPT_OFCDC_SC_NM,
        schoolCode: item.SD_SCHUL_CODE,
        schoolName: item.SCHUL_NM,
        schoolKind: item.SCHUL_KND_SC_NM,
        address: item.ORG_RDNMA || item.ORG_CONC,
      }));
      return res.json({ schools });
    }

    // Sometimes they return error response inside specific formats
    return res.json({ schools: [], message: "검색 결과가 없습니다." });
  } catch (error: any) {
    console.error("School search error:", error);
    return res.status(500).json({ error: "학교 검색 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요." });
  }
});

// 2. School Meal Info Proxy Endpoint
app.get("/api/meal", async (req, res) => {
  const officeCode = req.query.officeCode as string;
  const schoolCode = req.query.schoolCode as string;
  const date = req.query.date as string; // YYYYMMDD format
  const customKey = req.query.customKey as string || "";

  if (!officeCode || !schoolCode || !date) {
    return res.status(400).json({ error: "교육청 코드, 학교 코드, 날짜가 모두 필요합니다." });
  }

  try {
    const targetUrl = getNeisUrl("https://open.neis.go.kr/hub/mealServiceDietInfo", {
      pIndex: "1",
      pSize: "50",
      ATPT_OFCDC_SC_CODE: officeCode,
      SD_SCHUL_CODE: schoolCode,
      MLSV_YMD: date,
      customKey,
    });

    const response = await fetch(targetUrl);
    if (!response.ok) {
      throw new Error(`NEIS API responded with status: ${response.status}`);
    }

    const data = await response.json();

    if (data.RESULT && data.RESULT.CODE !== "INFO-000") {
      return res.json({ meals: [], message: data.RESULT.MESSAGE });
    }

    if (data.mealServiceDietInfo && data.mealServiceDietInfo[1] && data.mealServiceDietInfo[1].row) {
      const meals = data.mealServiceDietInfo[1].row.map((item: any) => ({
        mealCode: item.MMEAL_SC_CODE, // 1: 조식, 2: 중식, 3: 석식
        mealName: item.MMEAL_SC_NM,
        date: item.MLSV_YMD,
        dishHtml: item.DDISH_NM, // Contains HTML breaks like <br/> and allergy info in parenthesis
        originInfo: item.ORPLC_INFO,
        calorieInfo: item.CAL_INFO,
        nutritionInfo: item.NTR_INFO,
      }));
      return res.json({ meals });
    }

    return res.json({ meals: [], message: "급식 정보가 없습니다." });
  } catch (error: any) {
    console.error("Meal search error:", error);
    return res.status(500).json({ error: "급식 정보를 가져오는 도중 오류가 발생했습니다." });
  }
});

// Start server helper
async function start() {
  if (process.env.NODE_ENV !== "production") {
    // Development mode
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    console.log("Vite development server middleware mounted.");
  } else {
    // Production mode
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
    console.log("Serving static production files from /dist.");
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

start();
