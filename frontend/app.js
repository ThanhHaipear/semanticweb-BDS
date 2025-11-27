const endpointUrl = "http://localhost:3030/bds/query";

/* =================== HÀM CHUẨN HÓA =================== */
function normalizeText(str = "") {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/Ä'/g, "d")
    .replace(/Ä/g, "D")
    .toLowerCase()
    .replace(/[^0-9a-zA-Z\s.]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/* =================== TỪ KHÓA & BẢN ĐỒ =================== */
const LOCATION_MAP = {
  "tp hcm": ["tp hcm", "sai gon", "ho chi minh", "tphcm", "hcm"],
  "ha noi": ["ha noi", "hanoi"],
  "da nang": ["da nang", "danang"],
  "hue": ["hue"],
  "binh duong": ["binh duong", "thu dau mot"],
  "hai phong": ["hai phong", "haiphong"],
  "nha trang": ["nha trang", "khanh hoa"],
  "quang ninh": ["quang ninh", "ha long"],
  "quang nam": ["quang nam", "hoi an"],
  "da lat": ["da lat", "dalat"]
};

const DISTRICTS = {
  "tp hcm": ["quan 1", "quan 2", "quan 3", "quan 4", "quan 5", "quan 6", "quan 7",
    "quan 8", "quan 9", "quan 10", "quan 11", "quan 12",
    "binh thanh", "tan binh", "phu nhuan", "go vap", "binh tan",
    "tan phu", "thu duc", "thao dien"],
  "ha noi": ["hoan kiem", "ba dinh", "dong da", "hai ba trung", "cau giay",
    "thanh xuan", "tay ho", "long bien", "bac tu liem", "nam tu liem",
    "ha dong", "hoang mai"],
  "da nang": ["hai chau", "thanh khe", "son tra", "ngu hanh son", "cam le"]
};

const CATEGORY_KEYWORDS = {
  "nha pho": 1,
  "nha rieng": 1,
  "townhouse": 1,
  "can ho": 2,
  "chung cu": 2,
  "apartment": 2,
  "biet thu": 3,
  "villa": 3
};

/* =================== HÀM TRÍCH XUẤT =================== */
function extractTxType(text) {
  // Cho thuê
  if (/(thue|muon thue|cho thue|can thue|tim thue)/.test(text)) return 2;
  // Mua/Bán
  if (/(mua|ban|muon mua|can mua|tim mua|ban nha|ban can ho|ban biet thu)/.test(text)) return 1;
  return null;
}

function extractCategory(text) {
  for (const [keywords, id] of Object.entries(CATEGORY_KEYWORDS)) {
    if (text.includes(keywords)) return id;
  }
  return null;
}

function extractLocations(text) {
  let city = null;
  let district = null;

  // Tìm thành phố - chỉ match từ riêng biệt
  for (const [mainCity, variants] of Object.entries(LOCATION_MAP)) {
    if (variants.some(v => {
      // Tạo regex với word boundary để tránh match false positive
      const regex = new RegExp(`\\b${v}\\b`);
      return regex.test(text);
    })) {
      city = mainCity;
      break;
    }
  }

  // Tìm quận/huyện
  if (city && DISTRICTS[city]) {
    for (const dist of DISTRICTS[city]) {
      const regex = new RegExp(`\\b${dist}\\b`);
      if (regex.test(text)) {
        district = dist;
        break;
      }
    }
  } else {
    // Tìm trong tất cả quận nếu không có city cụ thể
    for (const dists of Object.values(DISTRICTS)) {
      const found = dists.find(d => {
        const regex = new RegExp(`\\b${d}\\b`);
        return regex.test(text);
      });
      if (found) {
        district = found;
        break;
      }
    }
  }

  return { city, district };
}

function extractAreaRange(text) {
  // Từ X đến Y m2 / m / m²
  let range = text.match(/(?:tu|from)\s*(\d+)\s*(?:m2?|m²|m)?\s*(?:den|toi|to)\s*(\d+)\s*(?:m2?|m²|m)?/);
  if (range) return { min: +range[1], max: +range[2] };

  // Trên X m2 / m
  let above = text.match(/(?:tren|over|lon hon)\s*(\d+)\s*(?:m2?|m²|m)?/);
  if (above) return { min: +above[1], max: 999999 };

  // Dưới X m2 / m
  let below = text.match(/(?:duoi|under|nho hon)\s*(\d+)\s*(?:m2?|m²|m)?/);
  if (below) return { min: 0, max: +below[1] };

  // Chính xác X m, X m2, X m² (±10m2)
  let single = text.match(/(\d+)\s*(?:m2?|m²|m)/);
  if (single) return { min: +single[1] - 10, max: +single[1] + 10 };

  return null;
}


function extractPriceRange(text, isRent) {
  // Khoảng giá: từ X đến Y
  const range = text.match(/(?:tu|from)\s*(\d+(?:[.,]\d+)?)\s*(tr(?:ieu)?|ty|ti)\s*(?:den|toi|to)\s*(\d+(?:[.,]\d+)?)\s*(tr(?:ieu)?|ty|ti)/);
  if (range) {
    const min = parseFloat(range[1].replace(",", ".")) * (range[2].startsWith("ty") || range[2].startsWith("ti") ? 1e9 : 1e6);
    const max = parseFloat(range[3].replace(",", ".")) * (range[4].startsWith("ty") || range[4].startsWith("ti") ? 1e9 : 1e6);
    return { min, max };
  }

  // Trên X
  const above = text.match(/(?:tren|over)\s*(\d+(?:[.,]\d+)?)\s*(tr(?:ieu)?|ty|ti)/);
  if (above) {
    const val = parseFloat(above[1].replace(",", ".")) * (above[2].startsWith("ty") || above[2].startsWith("ti") ? 1e9 : 1e6);
    return { min: val, max: 999999999999 };
  }

  // Dưới X
  const below = text.match(/(?:duoi|under)\s*(\d+(?:[.,]\d+)?)\s*(tr(?:ieu)?|ty|ti)/);
  if (below) {
    const val = parseFloat(below[1].replace(",", ".")) * (below[2].startsWith("ty") || below[2].startsWith("ti") ? 1e9 : 1e6);
    return { min: 0, max: val };
  }

  // Giá cụ thể (±20% cho thuê, ±30% cho mua)
  const single = text.match(/(\d+(?:[.,]\d+)?)\s*(tr(?:ieu)?|ty|ti)/);
  if (single) {
    const val = parseFloat(single[1].replace(",", ".")) * (single[2].startsWith("ty") || single[2].startsWith("ti") ? 1e9 : 1e6);
    const delta = isRent ? val * 0.2 : val * 0.3;
    return { min: val - delta, max: val + delta };
  }

  return null;
}

function extractAreaFromDesc(desc) {
  const match = desc.match(/(\d{2,4})\s*m[2²]/);
  return match ? parseFloat(match[1]) : null;
}

function extractFloors(text) {
  const match = text.match(/(\d+)\s*(?:tang|lau|floor)/);
  return match ? parseInt(match[1]) : null;
}

function extractBedrooms(text) {
  const match = text.match(/(\d+)\s*(?:phong ngu|pn|bedroom|br)/);
  return match ? parseInt(match[1]) : null;
}

function extractFurnishing(text) {
  if (text.includes("full noi that") || text.includes("full furnished")) return "full";
  if (text.includes("noi that co ban") || text.includes("basic furnished")) return "basic";
  if (text.includes("khong noi that") || text.includes("chua co noi that") || text.includes("unfurnished")) return "none";
  return null;
}

/* =================== TRUY VẤN FUSEKI với SPARQL FILTER =================== */
async function runQuery(showAll = false) {
  const input = document.getElementById("searchText").value.trim();
  const output = document.getElementById("output");

  const text = normalizeText(input);
  const txType = showAll ? null : extractTxType(text);
  const category = showAll ? null : extractCategory(text);
  const { city, district } = showAll ? {} : extractLocations(text);
  const areaRange = showAll ? null : extractAreaRange(text);
  const priceRange = showAll ? null : extractPriceRange(text, txType === 2);
  const floors = showAll ? null : extractFloors(text);
  const bedrooms = showAll ? null : extractBedrooms(text);
  const furnishing = showAll ? null : extractFurnishing(text);

  // Build SPARQL filters
  let filters = [];

  if (txType !== null) {
    filters.push(`?txTypeId = ${txType}`);
  }

  if (category !== null) {
    filters.push(`?categoryId = ${category}`);
  }

  if (areaRange && areaRange.max !== 999999) {
    filters.push(`(?area >= ${areaRange.min} && ?area <= ${areaRange.max})`);
  } else if (areaRange) {
    filters.push(`?area >= ${areaRange.min}`);
  }

  if (priceRange && priceRange.max !== 999999999999) {
    filters.push(`(?priceValue >= ${priceRange.min} && ?priceValue <= ${priceRange.max})`);
  } else if (priceRange) {
    filters.push(`?priceValue >= ${priceRange.min}`);
  }

  if (bedrooms !== null) {
    filters.push(`?bedrooms = ${bedrooms}`);
  }

  if (floors !== null) {
    filters.push(`?floors = ${floors}`);
  }

  const filterClause = filters.length > 0 ? `FILTER (${filters.join(' && ')})` : '';

  const query = `
PREFIX re: <https://example.com/realestate#>
SELECT ?title ?address ?priceValue ?description ?txTypeId ?categoryId ?area ?image ?bedrooms ?floors
WHERE {
  ?listing a re:Listing ;
           re:title ?title ;
           re:address ?address ;
           re:description ?description ;
           re:priceValue ?priceValue .
  OPTIONAL { ?listing re:txTypeId ?txTypeId . }
  OPTIONAL { ?listing re:categoryId ?categoryId . }
  OPTIONAL { ?listing re:area ?area . }
  OPTIONAL { ?listing re:image ?image . }
  OPTIONAL { ?listing re:bedrooms ?bedrooms . }
  OPTIONAL { ?listing re:floors ?floors . }
  ${filterClause}
}`;

  console.log("🔍 SPARQL Query:", query);

  try {
    const res = await fetch(endpointUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/sparql-query; charset=UTF-8",
        Accept: "application/sparql-results+json",
      },
      body: query,
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}: ${res.statusText}`);
    }

    const data = await res.json();
    const list = data?.results?.bindings || [];

    console.log("📊 Kết quả từ Fuseki:", list.length);

    if (list.length === 0 && !showAll) {
      output.innerHTML = "<p class='text-center text-warning mt-3'>⚠️ Không có dữ liệu từ Fuseki.</p>";
      return;
    }

    // Nếu showAll = true, không lọc gì cả
    if (showAll) {
      displayResults(list, output);
      return;
    }

    // Lọc thêm theo địa điểm (client-side vì REGEX phức tạp trong SPARQL)
    // CHỈ LỌC KHI CÓ YÊU CẦU CỤ THỂ VỀ ĐỊA ĐIỂM
    let filtered = list;

    // ===== Lọc nội thất sau khi lấy dữ liệu từ Fuseki =====
    if (furnishing) {
      filtered = filtered.filter(item => {
        const desc = normalizeText(item.description?.value || "");

        // Nội thất đầy đủ
        if (furnishing === "full") {
          return (
            desc.includes("full noi that") ||
            desc.includes("noi that day du") ||
            desc.includes("day du noi that")
          );
        }

        // Nội thất cơ bản
        if (furnishing === "basic") {
          return desc.includes("noi that co ban") ||
            desc.includes("noi that don gian");
        }

        // Không nội thất
        if (furnishing === "none") {
          return (
            desc.includes("khong noi that") ||
            desc.includes("chua co noi that") ||
            desc.includes("nha tran")
          );
        }

        return true;
      });
    }


    console.log("🗺️ Địa điểm tìm được:", { city, district });

    if (city || district) {
      filtered = list.filter((item) => {
        const addr = normalizeText(item.address?.value || "");
        const desc = normalizeText(item.description?.value || "");

        console.log("🏠 Đang kiểm tra:", addr);

        // Lọc theo thành phố
        if (city) {
          const cityVariants = LOCATION_MAP[city] || [];
          const hasCity = cityVariants.some(v => addr.includes(v));
          console.log(`  → City '${city}': ${hasCity}`);
          if (!hasCity) return false;
        }

        // Lọc theo quận/huyện
        if (district) {
          const hasDistrict = addr.includes(district);
          console.log(`  → District '${district}': ${hasDistrict}`);
          if (!hasDistrict) return false;
        }

        return true;
      });
    }

    console.log("✅ Sau khi lọc client:", filtered.length);
    displayResults(filtered, output);

  } catch (err) {
    console.error("❌ Lỗi:", err);
    output.innerHTML = `<p style='color:red;'>⚠️ Lỗi khi truy vấn Fuseki: ${err.message}</p>`;
  }
}

function displayResults(results, output) {
  if (results.length === 0) {
    output.innerHTML = "<p class='text-center text-warning mt-3'>❌ Không tìm thấy kết quả phù hợp.</p>";
    return;
  }

  output.innerHTML = `<p class='result-count'>Tìm thấy <strong>${results.length}</strong> kết quả</p>` +
    results
      .map((r) => {
        const title = r.title?.value || "(Không có tiêu đề)";
        const addr = r.address?.value || "(Không có địa chỉ)";
        const desc = r.description?.value || "";
        const price = Number(r.priceValue?.value || 0).toLocaleString("vi-VN");
        const area = r.area?.value ? `${r.area.value} m²` : "—";
        const img = r.image?.value || "https://placehold.co/400x250?text=Real+Estate";
        const txType = r.txTypeId?.value === "1" ? "🏷️ Bán" : "🏠 Cho thuê";
        const catName = { 1: "Nhà phố", 2: "Căn hộ", 3: "Biệt thự" }[r.categoryId?.value] || "";

        return `
        <div class="card shadow-sm p-3 mb-3">
          <img src="${img}" alt="image" class="card-img-top" onerror="this.src='https://placehold.co/400x250?text=Real+Estate'">
          <div class="card-body">
            <span class="badge">${txType}</span>
            ${catName ? `<span class="badge badge-category">${catName}</span>` : ''}
            <h5>${title}</h5>
            <p class="description">${desc}</p>
            <p>📍 ${addr}</p>
            <p>📐 Diện tích: <strong>${area}</strong></p>
            <p>💰 Giá: <strong>${price} đ</strong></p>
          </div>
        </div>`;
      })
      .join("");
}

// Hiển thị tất cả khi trang load
window.addEventListener('DOMContentLoaded', () => {
  runQuery(true);
});