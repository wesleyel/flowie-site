// Thin Cloudflare Pages Function (`GET /api/discussions` and `GET /api/discussions?number=<N>`)
// Reads read-only `GH_DISSCUSSION_TOKEN` from Cloudflare Pages env (or `.env` in local preview)
// and queries GitHub GraphQL `repository(owner: "wesleyel", name: "flowie").discussions`.

const GITHUB_GRAPHQL = 'https://api.github.com/graphql';
const REPO_OWNER = 'wesleyel';
const REPO_NAME = 'flowie';

const LIST_QUERY = `
  query DiscussionsList($owner: String!, $name: String!, $first: Int!, $after: String) {
    repository(owner: $owner, name: $name) {
      discussionCategories(first: 15) {
        nodes {
          id
          name
          slug
          emojiHTML
          description
        }
      }
      pinnedDiscussions(first: 6) {
        nodes {
          discussion {
            number
            title
            createdAt
            updatedAt
            upvoteCount
            isAnswered
            url
            category { name slug emojiHTML }
            author { login avatarUrl url }
            comments { totalCount }
          }
        }
      }
      discussions(first: $first, after: $after, orderBy: { field: UPDATED_AT, direction: DESC }) {
        totalCount
        pageInfo {
          hasNextPage
          endCursor
        }
        nodes {
          number
          title
          bodyText
          createdAt
          updatedAt
          upvoteCount
          isAnswered
          url
          category { id name slug emojiHTML }
          author { login avatarUrl url }
          labels(first: 5) {
            nodes { name color }
          }
          comments { totalCount }
        }
      }
    }
  }
`;

const DETAIL_QUERY = `
  query DiscussionDetail($owner: String!, $name: String!, $number: Int!) {
    repository(owner: $owner, name: $name) {
      discussion(number: $number) {
        number
        title
        bodyHTML
        createdAt
        updatedAt
        upvoteCount
        isAnswered
        url
        category { id name slug emojiHTML }
        author { login avatarUrl url }
        labels(first: 8) {
          nodes { name color }
        }
        comments { totalCount }
      }
    }
  }
`;

function stripEmojiWrapper(emojiHTML) {
  if (!emojiHTML) return '💬';
  return String(emojiHTML).replace(/<[^>]+>/g, '').trim() || '💬';
}

function jsonResponse(payload, status = 200, cacheSeconds = 45) {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control':
      status === 200
        ? `public, max-age=15, s-maxage=${cacheSeconds}, stale-while-revalidate=300`
        : 'no-store',
  };
  return new Response(JSON.stringify(payload), { status, headers });
}

export async function handleDiscussionsRequest(request, env) {
  if (request.method !== 'GET') {
    return jsonResponse({ error: 'Method not allowed' }, 405, 0);
  }

  const token =
    env?.GH_DISSCUSSION_TOKEN ||
    env?.GH_DISCUSSION_TOKEN ||
    env?.GITHUB_TOKEN ||
    '';

  if (!token) {
    return jsonResponse(
      { error: 'Missing GH_DISSCUSSION_TOKEN in environment' },
      503,
      0
    );
  }

  const url = new URL(request.url);
  const numParam = url.searchParams.get('number');

  try {
    if (numParam !== null) {
      const number = Number.parseInt(numParam, 10);
      if (!Number.isInteger(number) || number <= 0) {
        return jsonResponse({ error: 'Invalid discussion number' }, 400, 0);
      }

      const ghRes = await fetch(GITHUB_GRAPHQL, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
          'User-Agent': 'flowie-org-worker',
        },
        body: JSON.stringify({
          query: DETAIL_QUERY,
          variables: { owner: REPO_OWNER, name: REPO_NAME, number },
        }),
      });

      if (!ghRes.ok) {
        return jsonResponse({ error: `GitHub upstream HTTP ${ghRes.status}` }, 502, 0);
      }
      const result = await ghRes.json();
      const d = result?.data?.repository?.discussion;
      if (!d) {
        return jsonResponse({ error: 'Discussion not found' }, 404, 0);
      }

      return jsonResponse({
        discussion: {
          number: d.number,
          title: d.title,
          bodyHTML: d.bodyHTML,
          createdAt: d.createdAt,
          updatedAt: d.updatedAt,
          upvoteCount: d.upvoteCount,
          isAnswered: Boolean(d.isAnswered),
          url: d.url,
          category: d.category
            ? {
                name: d.category.name,
                slug: d.category.slug,
                emoji: stripEmojiWrapper(d.category.emojiHTML),
              }
            : null,
          author: d.author
            ? {
                login: d.author.login,
                avatarUrl: d.author.avatarUrl,
                url: d.author.url,
              }
            : null,
          labels: (d.labels?.nodes || []).filter(Boolean),
          commentCount: d.comments?.totalCount ?? 0,
        },
      });
    }

    const after = url.searchParams.get('after') || null;
    const ghRes = await fetch(GITHUB_GRAPHQL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'User-Agent': 'flowie-org-worker',
      },
      body: JSON.stringify({
        query: LIST_QUERY,
        variables: { owner: REPO_OWNER, name: REPO_NAME, first: 30, after },
      }),
    });

    if (!ghRes.ok) {
      return jsonResponse({ error: `GitHub upstream HTTP ${ghRes.status}` }, 502, 0);
    }

    const result = await ghRes.json();
    const repo = result?.data?.repository;
    if (!repo) {
      return jsonResponse({ error: 'Failed to load repository discussions' }, 502, 0);
    }

    const categories = (repo.discussionCategories?.nodes || [])
      .filter(Boolean)
      .map((c) => ({
        id: c.id,
        name: c.name,
        slug: c.slug,
        emoji: stripEmojiWrapper(c.emojiHTML),
        description: c.description,
      }));

    const pinnedNumbers = new Set();
    const pinned = (repo.pinnedDiscussions?.nodes || [])
      .map((n) => n?.discussion)
      .filter(Boolean)
      .map((d) => {
        pinnedNumbers.add(d.number);
        return {
          number: d.number,
          title: d.title,
          createdAt: d.createdAt,
          updatedAt: d.updatedAt,
          upvoteCount: d.upvoteCount,
          isAnswered: Boolean(d.isAnswered),
          url: d.url,
          pinned: true,
          category: d.category
            ? {
                name: d.category.name,
                slug: d.category.slug,
                emoji: stripEmojiWrapper(d.category.emojiHTML),
              }
            : null,
          author: d.author
            ? { login: d.author.login, avatarUrl: d.author.avatarUrl, url: d.author.url }
            : null,
          commentCount: d.comments?.totalCount ?? 0,
        };
      });

    const discussions = (repo.discussions?.nodes || [])
      .filter(Boolean)
      .map((d) => ({
        number: d.number,
        title: d.title,
        excerpt: String(d.bodyText || '').replace(/\s+/g, ' ').trim().slice(0, 180),
        createdAt: d.createdAt,
        updatedAt: d.updatedAt,
        upvoteCount: d.upvoteCount,
        isAnswered: Boolean(d.isAnswered),
        url: d.url,
        pinned: pinnedNumbers.has(d.number),
        category: d.category
          ? {
              name: d.category.name,
              slug: d.category.slug,
              emoji: stripEmojiWrapper(d.category.emojiHTML),
            }
          : null,
        author: d.author
          ? { login: d.author.login, avatarUrl: d.author.avatarUrl, url: d.author.url }
          : null,
        labels: (d.labels?.nodes || []).filter(Boolean),
        commentCount: d.comments?.totalCount ?? 0,
      }));

    return jsonResponse({
      totalCount: repo.discussions?.totalCount ?? discussions.length,
      pageInfo: repo.discussions?.pageInfo ?? { hasNextPage: false, endCursor: null },
      categories,
      pinned,
      discussions,
    });
  } catch (err) {
    return jsonResponse({ error: err instanceof Error ? err.message : 'Worker error' }, 500, 0);
  }
}

// Cloudflare Pages Function entry point (`GET /api/discussions`)
export async function onRequestGet(context) {
  return handleDiscussionsRequest(context.request, context.env);
}
