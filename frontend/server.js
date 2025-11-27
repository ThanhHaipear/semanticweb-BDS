import express from "express";
import fetch from "node-fetch";
import cors from "cors";

const app = express();
const PORT = 5174;

// 🟢 Fuseki endpoint
const FUSEKI_URL = "http://localhost:3030/bds/query";

app.use(cors());
app.use(express.static("."));

// Proxy để frontend truy vấn SPARQL mà không bị lỗi CORS
app.post("/sparql", express.text({ type: "*/*" }), async (req, res) => {
  try {
    console.log("📡 Gửi truy vấn SPARQL đến Fuseki...");

    const r = await fetch(FUSEKI_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/sparql-query; charset=UTF-8",
        "Accept": "application/sparql-results+json"
      },
      body: req.body
    });

    const text = await r.text();

    console.log("✅ Fuseki phản hồi:", r.status, r.statusText);

    // Nếu Fuseki trả lỗi, gửi lại cho frontend
    if (!r.ok) {
      res.status(r.status).send(text);
      return;
    }

    res
      .status(200)
      .set("Content-Type", r.headers.get("content-type") || "application/json")
      .send(text);
  } catch (err) {
    console.error("❌ Lỗi proxy SPARQL:", err);
    res.status(500).json({ error: "Không thể truy vấn dữ liệu RDF" });
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Server frontend đang chạy tại http://localhost:${PORT}`);
  console.log(`🔗 Đang kết nối đến Fuseki tại ${FUSEKI_URL}`);
});
