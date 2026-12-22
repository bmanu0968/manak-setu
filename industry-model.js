/* Reproducible synthetic dataset and a small random-forest classifier for the demo UI. */
const INDUSTRY_FEATURES = [
  { key: "electrical", label: "Electrical systems" },
  { key: "structural", label: "Structural materials" },
  { key: "foodContact", label: "Food / water contact" },
  { key: "personalSafety", label: "Personal safety" },
  { key: "electronics", label: "Electronics complexity" },
  { key: "infrastructure", label: "Infrastructure use" },
  { key: "domestic", label: "Domestic appliance use" },
  { key: "consumer", label: "Consumer market" }
];

const INDUSTRY_PROFILES = {
  "Electrical": [92, 15, 0, 30, 45, 10, 45, 65],
  "Construction": [20, 92, 5, 25, 10, 95, 15, 45],
  "Automotive & Safety": [40, 45, 0, 98, 15, 40, 35, 70],
  "Electronics & IT": [65, 12, 0, 30, 95, 10, 55, 80],
  "Consumer Goods": [15, 30, 15, 65, 15, 10, 55, 95],
  "Food & Beverage": [10, 15, 92, 40, 10, 15, 25, 75],
  "Home Appliances": [75, 25, 10, 45, 50, 10, 98, 90]
};

const INDUSTRY_OPTION_SETS = {
  "Electrical": [
    { name: "Electrical equipment manufacturing", focus: "Design and production of electrical products and assemblies.", role: "manufacturing", shift: [8, 4, 0, 0, 2, 0, 0, 0] },
    { name: "Power distribution and wiring", focus: "Cabling, switchgear, power distribution, and installation systems.", role: "application", shift: [2, 0, 0, 0, 0, 8, 0, 0] },
    { name: "Lighting and optoelectronics", focus: "LED sources, luminaires, optical performance, and lighting controls.", role: "components", shift: [-5, 0, 0, 0, 14, 0, 0, 2] },
    { name: "Electrical product testing", focus: "Electrical safety, performance checks, and test evidence.", role: "testing", shift: [0, 0, 0, 8, 5, 0, 0, 0] }
  ],
  "Construction": [
    { name: "Construction materials manufacturing", focus: "Production and quality control of materials used in buildings and civil works.", role: "manufacturing", shift: [0, 4, 0, 0, 0, 0, 0, 0] },
    { name: "Infrastructure and civil construction", focus: "Use in roads, buildings, water systems, and public infrastructure.", role: "application", shift: [0, -3, 0, 0, 0, 5, 0, 0] },
    { name: "Building products and distribution", focus: "Material supply, storage, traceability, and delivery to construction sites.", role: "components", shift: [0, 0, 0, 0, 0, 0, 0, 8] },
    { name: "Construction product testing", focus: "Material properties, sampling, and evidence of product performance.", role: "testing", shift: [0, 2, 0, 5, 0, 0, 0, 0] }
  ],
  "Automotive & Safety": [
    { name: "Protective equipment manufacturing", focus: "Design and production of helmets and other protective equipment.", role: "manufacturing", shift: [0, 0, 0, 2, 0, 0, 0, 0] },
    { name: "Automotive components and assembly", focus: "Vehicle components, assembly, and integration into vehicle systems.", role: "application", shift: [3, 0, 0, -3, 4, 4, 0, 0] },
    { name: "Safety equipment materials supply", focus: "Materials and components used in protective products.", role: "components", shift: [0, 2, 0, 0, 0, 0, 0, 0] },
    { name: "Protective product testing", focus: "Impact, strength, fit, and other product-specific safety tests.", role: "testing", shift: [0, 0, 0, 2, 0, 0, 0, 0] }
  ],
  "Electronics & IT": [
    { name: "Electronic product manufacturing", focus: "Product design, assembly, and production quality controls.", role: "manufacturing", shift: [2, 0, 0, 0, 2, 0, 0, 0] },
    { name: "Semiconductor and component supply", focus: "Electronic components, cells, modules, and supplier traceability.", role: "components", shift: [0, 0, 0, 0, 4, 0, 0, 0] },
    { name: "Consumer device assembly and distribution", focus: "Integration, packaging, and delivery of electronic devices.", role: "application", shift: [0, 0, 0, 0, -3, 0, 0, 8] },
    { name: "Electronics safety and compliance testing", focus: "Electrical safety, performance, and applicable product testing.", role: "testing", shift: [0, 0, 0, 4, 2, 0, 0, 0] }
  ],
  "Consumer Goods": [
    { name: "Consumer product manufacturing", focus: "Product design, production controls, and batch consistency.", role: "manufacturing", shift: [0, 0, 0, 0, 0, 0, 0, 2] },
    { name: "Materials and component supply", focus: "Raw materials, components, and supplier quality.", role: "components", shift: [0, 4, 0, 0, 0, 0, 0, 0] },
    { name: "Retail and product distribution", focus: "Product information, packaging, storage, and market delivery.", role: "application", shift: [0, 0, 0, 0, 0, 0, 0, 4] },
    { name: "Consumer product safety testing", focus: "Product-specific safety, durability, and performance checks.", role: "testing", shift: [0, 0, 0, 4, 0, 0, 0, 0] }
  ],
  "Food & Beverage": [
    { name: "Food and beverage processing", focus: "Processing operations, hygiene controls, and batch quality.", role: "manufacturing", shift: [0, 0, 2, 0, 0, 0, 0, 0] },
    { name: "Water treatment and bottling", focus: "Water treatment, hygienic filling, and packaged-water operations.", role: "application", shift: [0, 0, 4, 0, 0, 0, 0, 0] },
    { name: "Food-contact packaging supply", focus: "Containers, packaging materials, and packaging supply chains.", role: "components", shift: [0, 2, 0, 0, 0, 0, 0, 4] },
    { name: "Food and water safety testing", focus: "Microbiological, chemical, and physical product checks.", role: "testing", shift: [0, 0, 2, 4, 0, 0, 0, 0] }
  ],
  "Home Appliances": [
    { name: "Domestic appliance manufacturing", focus: "Appliance assembly, production quality, and factory controls.", role: "manufacturing", shift: [0, 0, 0, 0, 0, 0, 0, 2] },
    { name: "Appliance components and materials", focus: "Motors, heating elements, controls, materials, and component supply.", role: "components", shift: [4, 2, 0, 0, 2, 0, 0, 0] },
    { name: "Appliance installation and servicing", focus: "Installation conditions, operation, servicing, and end-user use.", role: "application", shift: [0, 0, 0, 0, 0, 0, -3, 4] },
    { name: "Appliance safety and performance testing", focus: "Electrical safety, performance, durability, and applicable tests.", role: "testing", shift: [0, 0, 0, 4, 2, 0, 0, 0] }
  ]
};

const PRODUCT_INDUSTRY_OPTION_OVERRIDES = {
  cement: [
    { name: "Cement and clinker manufacturing", focus: "Clinker production, cement grinding, and batch quality control.", role: "manufacturing", shift: [0, 5, 0, 0, 0, 3, 0, 0] },
    { name: "Ready-mix and precast concrete", focus: "Concrete batching, precast production, and constituent-material control.", role: "application", shift: [-4, 0, 0, 0, 0, 3, 0, 3] },
    { name: "Infrastructure and civil construction", focus: "Use of cement in buildings, roads, bridges, and public works.", role: "components", shift: [0, -4, 0, 0, 0, 5, 0, 0] },
    { name: "Aggregates and construction materials supply", focus: "Limestone, aggregates, additives, storage, and delivery to cement users.", role: "testing", shift: [0, 2, 0, 0, 0, 0, 0, 5] }
  ],
  tmt: [
    { name: "Steelmaking and rebar rolling", focus: "Steel production, rolling, and control of reinforcement-bar properties.", role: "manufacturing", shift: [0, 8, 0, 0, 0, 2, 0, 0] },
    { name: "Construction and infrastructure contractors", focus: "Rebar use in reinforced concrete and civil construction projects.", role: "application", shift: [0, -2, 0, 0, 0, 6, 0, 0] },
    { name: "Metallurgical testing and inspection", focus: "Chemical composition, tensile properties, bend tests, and inspection.", role: "testing", shift: [0, 5, 0, 3, 0, 0, 0, 0] },
    { name: "Steel distribution and fabrication", focus: "Bar storage, traceability, processing, and supply to projects.", role: "components", shift: [0, 2, 0, 0, 0, 0, 0, 6] }
  ],
  hdpe: [
    { name: "Polymer resin and HDPE pipe manufacturing", focus: "Resin selection, extrusion, dimensions, and pipe production controls.", role: "manufacturing", shift: [0, 7, 0, 0, 0, 0, 0, 0] },
    { name: "Potable-water infrastructure", focus: "Water-supply networks, installation, and service conditions.", role: "application", shift: [0, 0, 5, 0, 0, 6, 0, 0] },
    { name: "Plumbing and pipe distribution", focus: "Pipe fittings, storage, traceability, and supply to installers.", role: "components", shift: [0, 0, 2, 0, 0, 2, 0, 5] },
    { name: "Plastic pipe testing and inspection", focus: "Dimensions, hydrostatic strength, material properties, and sampling.", role: "testing", shift: [0, 5, 0, 4, 0, 0, 0, 0] }
  ],
  steeltube: [
    { name: "Steel tube and pipe manufacturing", focus: "Tube forming, dimensions, welding, coating, and production controls.", role: "manufacturing", shift: [0, 7, 0, 0, 0, 0, 0, 0] },
    { name: "Water, gas, and mechanical installations", focus: "Tube use in distribution networks and mechanical applications.", role: "application", shift: [0, 0, 0, 0, 0, 5, 0, 0] },
    { name: "Steel service centres and distribution", focus: "Storage, processing, identification, and delivery of steel tubes.", role: "components", shift: [0, 3, 0, 0, 0, 0, 0, 5] },
    { name: "Metallurgical and pressure testing", focus: "Dimensions, tensile properties, flattening, and hydrostatic checks.", role: "testing", shift: [0, 5, 0, 3, 0, 0, 0, 0] }
  ]
};

const INDUSTRY_ROLE_DETAILS = {
  manufacturing: {
    advantage: "Closer control over production processes and batch-to-batch consistency.",
    disadvantage: "Requires process controls, equipment investment, and ongoing quality records."
  },
  application: {
    advantage: "Highlights end-use performance and whether the product suits its intended application.",
    disadvantage: "Results can depend on installation, operating conditions, and how the product is used."
  },
  components: {
    advantage: "Makes material/component sourcing and supplier traceability visible.",
    disadvantage: "Supplier variation and incoming-material checks can affect product consistency."
  },
  testing: {
    advantage: "Connects product claims to measurable tests and documented evidence.",
    disadvantage: "Testing requires representative samples, suitable facilities, time, and cost."
  }
};

function getProductIndustryOptions(product) {
  return PRODUCT_INDUSTRY_OPTION_OVERRIDES[product.id] || INDUSTRY_OPTION_SETS[product.sector] || [];
}

function getProductIndustryProfile(product, option) {
  const base = INDUSTRY_PROFILES[product.sector];
  return base.map((value, index) => Math.max(0, Math.min(100, value + option.shift[index])));
}

function createIndustryRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function trainIndustryForest(dataset, treeCount = 35) {
  const trainingRows = dataset.filter(row => row.split === "train");
  const random = createIndustryRandom(9173);
  const classNames = [...new Set(trainingRows.map(row => row.industry))];
  const featureCount = INDUSTRY_FEATURES.length;

  function makeLeaf(rows) {
    const counts = new Map(classNames.map(name => [name, 0]));
    for (const row of rows) counts.set(row.industry, counts.get(row.industry) + 1);
    return { counts: Object.fromEntries(counts), total: rows.length };
  }

  function impurity(rows) {
    const counts = new Map();
    for (const row of rows) counts.set(row.industry, (counts.get(row.industry) || 0) + 1);
    return 1 - [...counts.values()].reduce((sum, count) => sum + (count / rows.length) ** 2, 0);
  }

  function grow(rows, depth) {
    const leaf = makeLeaf(rows);
    if (depth >= 9 || rows.length < 4 || impurity(rows) === 0) return leaf;

    const featureIndices = Array.from({ length: featureCount }, (_, i) => i);
    for (let i = featureIndices.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [featureIndices[i], featureIndices[j]] = [featureIndices[j], featureIndices[i]];
    }

    let best = null;
    for (const feature of featureIndices.slice(0, 3)) {
      const values = [...new Set(rows.map(row => row.features[feature]))].sort((a, b) => a - b);
      const thresholds = values.slice(0, -1).map((value, i) => (value + values[i + 1]) / 2);
      for (const threshold of thresholds) {
        const left = rows.filter(row => row.features[feature] <= threshold);
        const right = rows.filter(row => row.features[feature] > threshold);
        if (left.length < 2 || right.length < 2) continue;
        const score = left.length / rows.length * impurity(left) + right.length / rows.length * impurity(right);
        if (!best || score < best.score) best = { feature, threshold, left, right, score };
      }
    }
    if (!best || best.score >= impurity(rows)) return leaf;
    return {
      feature: best.feature,
      threshold: best.threshold,
      left: grow(best.left, depth + 1),
      right: grow(best.right, depth + 1)
    };
  }

  const trees = Array.from({ length: treeCount }, () => {
    const sample = Array.from({ length: trainingRows.length }, () =>
      trainingRows[Math.floor(random() * trainingRows.length)]);
    return grow(sample, 0);
  });

  function predict(features) {
    const votes = Object.fromEntries(classNames.map(name => [name, 0]));
    for (const tree of trees) {
      let node = tree;
      while (node.left) node = features[node.feature] <= node.threshold ? node.left : node.right;
      const total = node.total || 1;
      for (const name of classNames) votes[name] += node.counts[name] / total;
    }
    const ranked = classNames.map(industry => ({ industry, score: votes[industry] / trees.length }))
      .sort((a, b) => b.score - a.score);
    return { industry: ranked[0].industry, confidence: ranked[0].score, ranked };
  }

  return { predict };
}

function evaluateIndustryModel(dataset, model) {
  const classes = [...new Set(dataset.map(row => row.industry))];
  const matrix = Object.fromEntries(classes.map(actual =>
    [actual, Object.fromEntries(classes.map(predicted => [predicted, 0]))]));
  let correct = 0;
  let total = 0;
  for (const row of dataset.filter(item => item.split === "test")) {
    const prediction = model.predict(row.features).industry;
    matrix[row.industry][prediction]++;
    if (prediction === row.industry) correct++;
    total++;
  }
  const perIndustry = classes.map(industry => {
    const truePositive = matrix[industry][industry];
    const actualCount = Object.values(matrix[industry]).reduce((sum, count) => sum + count, 0);
    const predictedCount = classes.reduce((sum, actual) => sum + matrix[actual][industry], 0);
    const precision = predictedCount ? truePositive / predictedCount : 0;
    const recall = actualCount ? truePositive / actualCount : 0;
    return { industry, precision, recall, support: actualCount };
  });
  return { accuracy: total ? correct / total : 0, correct, total, matrix, perIndustry };
}

function buildProductIndustryDataset(product, options) {
  let seed = 26107;
  for (const character of product.id) seed = (seed * 31 + character.charCodeAt(0)) >>> 0;
  const random = createIndustryRandom(seed);
  return options.flatMap(option => {
    const profile = getProductIndustryProfile(product, option);
    return Array.from({ length: 40 }, (_, sample) => ({
      industry: option.name,
      features: profile.map(value => Math.max(0, Math.min(100,
        value + Math.round((random() + random() + random() - 1.5) * 10)))),
      split: sample % 5 === 0 ? "test" : "train"
    }));
  });
}
