import { NextResponse } from "next/server";

const GITHUB_HEADERS = {
  Accept: "application/vnd.github+json",
  "User-Agent": "SkillBridge-AI-Crawler",
};

function parseGitHubUrl(url: string): { owner: string; repo: string } | null {
  try {
    const cleaned = url.trim().replace(/\.git$/, "");
    const parsed = new URL(cleaned);
    if (!parsed.hostname.includes("github.com")) return null;
    const parts = parsed.pathname.split("/").filter(Boolean);
    if (parts.length < 2) return null;
    return { owner: parts[0], repo: parts[1] };
  } catch {
    return null;
  }
}

// Extract username from "https://github.com/username" or plain "username"
function parseGitHubUsername(profileInput: string): string | null {
  const trimmed = (profileInput || "").trim().replace(/\/+$/, "");
  if (!trimmed) return null;
  try {
    if (trimmed.includes("github.com")) {
      const parsed = new URL(
        trimmed.startsWith("http") ? trimmed : `https://${trimmed}`
      );
      const parts = parsed.pathname.split("/").filter(Boolean);
      return parts[0] || null;
    }
  } catch {
    return null;
  }
  return trimmed.replace(/^@/, "");
}

export async function POST(req: Request) {
  try {
    const { repoUrl, githubProfileUrl } = await req.json();
    const target = parseGitHubUrl(repoUrl || "");
    const username = parseGitHubUsername(githubProfileUrl || "");

    if (!username) {
      return NextResponse.json(
        { error: "Please save your GitHub Profile link first so we can verify your contributions." },
        { status: 400 }
      );
    }

    if (!target) {
      return NextResponse.json(
        { error: "Please enter a valid public GitHub repository URL (e.g. https://github.com/owner/repo)." },
        { status: 400 }
      );
    }

    const baseUrl = `https://api.github.com/repos/${target.owner}/${target.repo}`;

    // 1. Fetch repo info, languages, and contributors in parallel
    const [repoRes, langRes, contribRes] = await Promise.all([
      fetch(baseUrl, { headers: GITHUB_HEADERS }),
      fetch(`${baseUrl}/languages`, { headers: GITHUB_HEADERS }),
      fetch(`${baseUrl}/contributors?per_page=100`, { headers: GITHUB_HEADERS }),
    ]);

    if (repoRes.status === 404) {
      return NextResponse.json(
        { error: "Repository not found. Make sure it exists and is Public." },
        { status: 404 }
      );
    }
    if (!repoRes.ok) {
      return NextResponse.json(
        { error: "GitHub API limit reached or unavailable. Please try again shortly." },
        { status: 503 }
      );
    }

    const repoData = await repoRes.json();
    const langData: Record<string, number> = langRes.ok ? await langRes.json() : {};
    const contribData: Array<{ login?: string }> = contribRes.ok
      ? await contribRes.json()
      : [];

    // 2. Ownership / Contributor verification check
    const lowerUser = username.toLowerCase();
    const isOwner = repoData.owner?.login?.toLowerCase() === lowerUser;
    const isContributor =
      Array.isArray(contribData) &&
      contribData.some((c) => c.login?.toLowerCase() === lowerUser);

    if (!isOwner && !isContributor) {
      return NextResponse.json(
        {
          error: `Ownership check failed: "${username}" was not found as the owner or a contributor of ${repoData.full_name}.`,
        },
        { status: 403 }
      );
    }

    const ownershipRole = isOwner ? "Verified Owner" : "Verified Contributor";

    const totalBytes = Object.values(langData).reduce((sum, val) => sum + val, 0);
    const languages = Object.entries(langData)
      .map(([name, bytes]) => ({
        name,
        percent: totalBytes > 0 ? Math.round((bytes / totalBytes) * 100) : 0,
      }))
      .filter((l) => l.percent > 0)
      .slice(0, 6);

    const detectedTools = new Set<string>(languages.map((l) => l.name));

    // 3. Crawl full project file tree
    const defaultBranch = repoData.default_branch || "main";
    const treeRes = await fetch(
      `${baseUrl}/git/trees/${defaultBranch}?recursive=1`,
      { headers: GITHUB_HEADERS }
    );

    const filePaths: string[] = [];
    if (treeRes.ok) {
      const treeData = await treeRes.json();
      if (Array.isArray(treeData.tree)) {
        treeData.tree.forEach((node: { path: string; type: string }) => {
          if (node.type === "blob") filePaths.push(node.path);
        });
      }
    }

    const lowerPaths = filePaths.map((p) => p.toLowerCase());
    if (lowerPaths.some((p) => p.includes("next.config"))) detectedTools.add("Next.js");
    if (lowerPaths.some((p) => p.includes("tailwind.config") || p.endsWith("globals.css")))
      detectedTools.add("Tailwind CSS");
    if (lowerPaths.some((p) => p.endsWith("dockerfile") || p.includes("docker-compose")))
      detectedTools.add("Docker");
    if (lowerPaths.some((p) => p.endsWith(".sql"))) detectedTools.add("SQL");
    if (lowerPaths.some((p) => p.endsWith("prisma/schema.prisma"))) detectedTools.add("Prisma");
    if (lowerPaths.some((p) => p.endsWith("pom.xml") || p.endsWith("build.gradle")))
      detectedTools.add("Java");

    const pkgPath = filePaths.find(
      (p) => p.endsWith("package.json") && p.split("/").length <= 2
    );
    if (pkgPath) {
      const pkgRes = await fetch(`${baseUrl}/contents/${pkgPath}`, {
        headers: GITHUB_HEADERS,
      });
      if (pkgRes.ok) {
        const pkgFile = await pkgRes.json();
        if (pkgFile.content) {
          const decoded = Buffer.from(pkgFile.content, "base64").toString("utf-8");
          const pkgJson = JSON.parse(decoded);
          const allDeps = {
            ...(pkgJson.dependencies || {}),
            ...(pkgJson.devDependencies || {}),
          };
          const depNames = Object.keys(allDeps).join(" ").toLowerCase();

          if (depNames.includes("next")) detectedTools.add("Next.js");
          if (depNames.includes("react")) detectedTools.add("React");
          if (depNames.includes("tailwindcss")) detectedTools.add("Tailwind CSS");
          if (depNames.includes("@supabase/supabase-js")) detectedTools.add("Supabase");
          if (depNames.includes("firebase")) detectedTools.add("Firebase");
          if (depNames.includes("express")) detectedTools.add("Express.js");
          if (depNames.includes("vue")) detectedTools.add("Vue.js");
          if (depNames.includes("@google/generative-ai")) detectedTools.add("Google Gemini API");
          if (depNames.includes("mongoose") || depNames.includes("mongodb"))
            detectedTools.add("MongoDB");
        }
      }
    }

    const reqPath = filePaths.find(
      (p) => p.endsWith("requirements.txt") && p.split("/").length <= 2
    );
    if (reqPath) {
      const pyRes = await fetch(`${baseUrl}/contents/${reqPath}`, {
        headers: GITHUB_HEADERS,
      });
      if (pyRes.ok) {
        const pyFile = await pyRes.json();
        if (pyFile.content) {
          const text = Buffer.from(pyFile.content, "base64")
            .toString("utf-8")
            .toLowerCase();
          if (text.includes("django")) detectedTools.add("Django");
          if (text.includes("flask")) detectedTools.add("Flask");
          if (text.includes("fastapi")) detectedTools.add("FastAPI");
          if (text.includes("pandas")) detectedTools.add("Pandas");
          if (text.includes("tensorflow")) detectedTools.add("TensorFlow");
          if (text.includes("torch")) detectedTools.add("PyTorch");
        }
      }
    }

    return NextResponse.json({
      repoName: repoData.full_name,
      repoUrl: repoData.html_url,
      description: repoData.description || "Public GitHub repository",
      stars: repoData.stargazers_count || 0,
      fileCount: filePaths.length,
      lastUpdated: repoData.pushed_at,
      ownershipRole,
      languages,
      detectedTools: Array.from(detectedTools),
    });
  } catch (error) {
    console.error("GitHub Crawler Error:", error);
    return NextResponse.json(
      { error: "Unable to analyze GitHub repository right now." },
      { status: 500 }
    );
  }
}