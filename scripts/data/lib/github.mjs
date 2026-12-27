// Fetches a git blob from GitHub at a pinned SHA and verifies it before anything else touches it.
import { createHash } from 'node:crypto';

const API = 'https://api.github.com';

/** Git's object id for a blob: sha1("blob <size>\0" + content). */
export function gitBlobSha(buffer) {
    return createHash('sha1').update(Buffer.concat([Buffer.from(`blob ${buffer.length}\0`), buffer])).digest('hex');
}

export function sha256(buffer) {
    return createHash('sha256').update(buffer).digest('hex');
}

async function getJson(url, token, attempt = 1) {
    const headers = {
        accept: 'application/vnd.github+json',
        'x-github-api-version': '2022-11-28',
        'user-agent': 'off-radar-data-pipeline',
    };
    if (token) headers.authorization = `Bearer ${token}`;

    const response = await fetch(url, { headers, signal: AbortSignal.timeout(30_000) });
    if ((response.status === 403 || response.status === 429) && attempt < 3) {
        const reset = Number(response.headers.get('x-ratelimit-reset') || 0) * 1000;
        const waitMs = reset > Date.now() ? Math.min(reset - Date.now(), 60_000) : 2_000 * attempt;
        await new Promise((r) => setTimeout(r, waitMs));
        return getJson(url, token, attempt + 1);
    }
    if (!response.ok) {
        throw new Error(`GitHub API ${response.status} for ${url}`);
    }
    return response.json();
}

/**
 * Downloads the blob for `source` and checks its git object id and size against the pinned values.
 * A mismatch means the source changed since it was reviewed, so the pipeline stops.
 */
export async function fetchPinnedBlob(source, token) {
    const [owner, repo] = source.repo.split('/');
    const json = await getJson(`${API}/repos/${owner}/${repo}/git/blobs/${source.blobSha}`, token);
    if (json.encoding !== 'base64') throw new Error(`[${source.id}] unexpected blob encoding ${json.encoding}`);
    const buffer = Buffer.from(json.content, 'base64');

    if (buffer.length !== source.size) {
        throw new Error(`[${source.id}] size ${buffer.length} does not match pinned size ${source.size}`);
    }
    const actual = gitBlobSha(buffer);
    if (actual !== source.blobSha) {
        throw new Error(`[${source.id}] blob ${actual} does not match pinned ${source.blobSha}. Review the source before updating the pin.`);
    }
    return buffer;
}
