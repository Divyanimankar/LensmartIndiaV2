// src/app/api/prescription/route.js
// Prescription image/PDF ko Shopify Files ke "Prescription Images" folder me save karta hai.
// Admin token sirf server par rehta hai (browser tak nahi jata).

export const runtime = "nodejs";

const API_VERSION = "2025-01";
const MAX_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "application/pdf": "pdf",
};

/* Shopify Files me folder ka naam (.env.local me SHOPIFY_FILES_FOLDER se badal sakti ho) */
const FOLDER_NAME = process.env.SHOPIFY_FILES_FOLDER || "Prescription Images";

/* ---------- Admin token ----------
   Option A (purana custom app): SHOPIFY_ADMIN_ACCESS_TOKEN
   Option B (naya Dev Dashboard app): SHOPIFY_ADMIN_CLIENT_ID + SHOPIFY_ADMIN_CLIENT_SECRET
   (B me token 24 ghante ka hota hai, yahin apne aap naya ban jata hai) */

const adminDomain = () =>
  process.env.SHOPIFY_ADMIN_DOMAIN || process.env.SHOPIFY_STORE_DOMAIN;

let cachedToken = { value: "", expiresAt: 0 };

async function getAdminToken() {
  if (process.env.SHOPIFY_ADMIN_ACCESS_TOKEN) {
    return process.env.SHOPIFY_ADMIN_ACCESS_TOKEN;
  }

  /* newsletter route wale hi naam bhi chalenge */
  const clientId =
    process.env.SHOPIFY_ADMIN_CLIENT_ID || process.env.SHOPIFY_CLIENT_ID;
  const clientSecret =
    process.env.SHOPIFY_ADMIN_CLIENT_SECRET || process.env.SHOPIFY_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error("Shopify admin credentials missing.");
  }

  /* 5 minute bachte hi naya token lo */
  if (cachedToken.value && Date.now() < cachedToken.expiresAt - 5 * 60 * 1000) {
    return cachedToken.value;
  }

  const res = await fetch(`https://${adminDomain()}/admin/oauth/access_token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: clientId,
      client_secret: clientSecret,
    }),
    cache: "no-store",
  });

  const json = await res.json().catch(() => ({}));

  if (!res.ok || !json.access_token) {
    console.error("Shopify token error:", JSON.stringify(json));
    throw new Error("Could not get Shopify admin token.");
  }

  cachedToken = {
    value: json.access_token,
    expiresAt: Date.now() + (Number(json.expires_in) || 86399) * 1000,
  };

  return cachedToken.value;
}

async function adminFetch(query, variables, version = API_VERSION) {
  const token = await getAdminToken();

  const res = await fetch(
    `https://${adminDomain()}/admin/api/${version}/graphql.json`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Shopify-Access-Token": token,
      },
      body: JSON.stringify({ query, variables }),
      cache: "no-store",
    },
  );

  const json = await res.json();

  if (!res.ok || json.errors) {
    console.error("Shopify admin error:", JSON.stringify(json.errors || json));
    throw new Error("Shopify request failed.");
  }

  return json.data;
}

const STAGED_UPLOAD = `
  mutation ($input: [StagedUploadInput!]!) {
    stagedUploadsCreate(input: $input) {
      stagedTargets {
        url
        resourceUrl
        parameters { name value }
      }
      userErrors { field message }
    }
  }
`;

const FILE_CREATE = `
  mutation ($files: [FileCreateInput!]!) {
    fileCreate(files: $files) {
      files { id fileStatus }
      userErrors { field message }
    }
  }
`;

const FILE_STATUS = `
  query ($id: ID!) {
    node(id: $id) {
      ... on MediaImage { fileStatus image { url } }
      ... on GenericFile { fileStatus url }
    }
  }
`;

/* Folder me move karna: Shopify me ye abhi sirf "unstable" API me hai.
   Fail ho to upload kharab nahi hota, file Files ke main folder me rehti hai. */
const FILE_MOVE = `
  mutation ($files: [FileUpdateInput!]!) {
    fileUpdate(files: $files) {
      files { id }
      userErrors { field message }
    }
  }
`;

async function moveToFolder(id) {
  const paths = [
    `public/${FOLDER_NAME}`,
    `public/${FOLDER_NAME.toLowerCase().replace(/\s+/g, "-")}`,
  ];

  for (const parentDirectoryPath of paths) {
    try {
      const data = await adminFetch(
        FILE_MOVE,
        { files: [{ id, parentDirectoryPath }] },
        "unstable",
      );

      const errors = data?.fileUpdate?.userErrors || [];
      if (!errors.length) return true;

      console.error("Folder move error:", parentDirectoryPath, JSON.stringify(errors));
    } catch (error) {
      console.error("Folder move failed:", parentDirectoryPath, error?.message);
    }
  }

  return false;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function POST(request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!file || typeof file === "string") {
      return Response.json({ error: "No file received." }, { status: 400 });
    }

    const ext = ALLOWED[file.type];

    if (!ext) {
      return Response.json(
        { error: "Only JPG, PNG or PDF files are allowed." },
        { status: 400 },
      );
    }

    if (file.size > MAX_SIZE) {
      return Response.json(
        { error: "File is too large. Maximum size is 5 MB." },
        { status: 400 },
      );
    }

    /* unguessable naam (prescription private jaisa rahe) */
    const filename = `prescription-${Date.now()}-${crypto.randomUUID()}.${ext}`;
    const isImage = file.type.startsWith("image/");

    /* 1) Shopify se upload ki jagah maango */
    const staged = await adminFetch(STAGED_UPLOAD, {
      input: [
        {
          filename,
          mimeType: file.type,
          httpMethod: "POST",
          resource: isImage ? "IMAGE" : "FILE",
        },
      ],
    });

    const target = staged.stagedUploadsCreate.stagedTargets?.[0];

    if (!target || staged.stagedUploadsCreate.userErrors?.length) {
      throw new Error("Could not start upload.");
    }

    /* 2) File upload karo */
    const body = new FormData();
    target.parameters.forEach(({ name, value }) => body.append(name, value));
    body.append("file", file, filename);

    const uploadRes = await fetch(target.url, { method: "POST", body });

    if (!uploadRes.ok) {
      throw new Error("Upload to storage failed.");
    }

    /* 3) Shopify Files me register karo */
    const created = await adminFetch(FILE_CREATE, {
      files: [
        {
          originalSource: target.resourceUrl,
          contentType: isImage ? "IMAGE" : "FILE",
          filename,
          alt: "Customer prescription",
        },
      ],
    });

    const info = created.fileCreate;

    if (info.userErrors?.length || !info.files?.[0]) {
      throw new Error("Could not save file in Shopify.");
    }

    const id = info.files[0].id;

    /* 4) URL ready hone tak thoda ruko (processing me kuch second lagte hain) */
    let url = "";

    for (let attempt = 0; attempt < 8 && !url; attempt += 1) {
      await sleep(600);
      const status = await adminFetch(FILE_STATUS, { id });
      const node = status.node;
      url = node?.image?.url || node?.url || "";
    }

    /* 5) "Prescription Images" folder me daalo (best effort) */
    const inFolder = url ? await moveToFolder(id) : false;

    return Response.json({ id, url, filename, inFolder });
  } catch (error) {
    console.error("Prescription upload error:", error);
    return Response.json(
      { error: "Could not upload prescription. Please try again." },
      { status: 500 },
    );
  }
}