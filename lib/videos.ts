import "server-only";

export type Video = {
  id: string; // YouTube id, or "search:<query>" for a search card
  title: string;
  channel: string;
  description: string;
  url: string;
  thumbnail: string | null;
};

const yt = (id: string, title: string, channel: string, description: string, tags: string[]) => ({
  video: {
    id,
    title,
    channel,
    description,
    url: `https://www.youtube.com/watch?v=${id}`,
    thumbnail: `https://i.ytimg.com/vi/${id}/mqdefault.jpg`,
  } satisfies Video,
  tags,
});

// Hand-picked, verified (oEmbed) educational videos used when YOUTUBE_API_KEY is not set.
const POOL = [
  yt("D6xkbGLQesk", "Introduction to Big O Notation and Time Complexity", "CS Dojo", "Clear beginner intro to Big-O and how running time grows.", ["big", "complexity", "introduction", "notation", "time"]),
  yt("RBSGKlAvoiM", "Data Structures Easy to Advanced Course", "freeCodeCamp.org", "Full course by a Google engineer: arrays, lists, stacks, queues, trees, hashing.", ["data", "structures", "arrays", "array", "strings", "introduction"]),
  yt("zg9ih6SVACc", "Data Structures - Computer Science Course for Beginners", "freeCodeCamp.org", "Beginner-friendly tour of the core data structures.", ["data", "structures", "arrays", "array"]),
  yt("B31LgI4Y4DQ", "Data Structures - Full Course Using C and C++", "freeCodeCamp.org", "Arrays, linked lists, stacks and queues implemented step by step.", ["arrays", "array", "linked", "lists", "stacks", "queues", "strings"]),
  yt("njTh_OwMljA", "Data Structures: Linked Lists", "HackerRank", "Nodes, pointers and the trade-offs of linked lists in 6 minutes.", ["linked", "lists", "list", "nodes", "pointers"]),
  yt("2ybLD6_2gKM", "You will never ask about pointers again", "Low Level", "A visual explanation of pointers that makes linked structures click.", ["pointers", "linked", "nodes"]),
  yt("wjI1WNcIntg", "Data Structures: Stacks and Queues", "HackerRank", "LIFO vs FIFO with simple examples and code.", ["stacks", "stack", "lifo", "queues", "queue", "fifo"]),
  yt("KEEKn7Me-ms", "Algorithms: Recursion", "HackerRank", "How recursion works, base cases and the call stack.", ["recursion", "recursive", "base", "case"]),
  yt("ngCos392W4w", "5 Simple Steps for Solving Any Recursive Problem", "Reducible", "A practical recipe for writing recursive functions.", ["recursion", "recursive"]),
  yt("oSWTXtMglKE", "Data Structures: Trees", "HackerRank", "Binary trees and binary search trees explained.", ["trees", "tree", "binary", "search", "bst"]),
  yt("1-l_UOFi1Xw", "Introduction to Trees", "CS Dojo", "Tree terminology and traversal for beginners.", ["trees", "tree", "binary", "heaps"]),
  yt("shs0KM3wKv8", "Data Structures: Hash Tables", "HackerRank", "Hash functions, collisions and chaining.", ["hashing", "hash", "tables", "collisions"]),
  yt("xlVX7dXLS64", "Breadth First Search (BFS): Visualized and Explained", "Reducible", "Animated walk-through of BFS on graphs.", ["graphs", "graph", "bfs", "breadth", "traversal"]),
  yt("pcKY4hjDrxk", "Graph Traversals - BFS & DFS", "Abdul Bari", "Classic lecture on breadth-first and depth-first search.", ["graphs", "graph", "bfs", "dfs", "traversal", "depth"]),
  yt("TIbUeeksXcI", "Depth First & Breadth First Graph Search", "Back To Back SWE", "Interview-style explanation of DFS and BFS.", ["graphs", "graph", "dfs", "bfs", "depth"]),
  yt("kPRA0W1kECg", "15 Sorting Algorithms in 6 Minutes", "Timo Bingmann", "Watch the sorting algorithms side by side.", ["sorting", "sort", "algorithms"]),
  yt("4VqmGXwpLqc", "Merge sort in 3 minutes", "Michael Sambol", "Merge sort explained quickly with a diagram.", ["sorting", "merge", "sort"]),
  yt("WUvTyaaNkzM", "The essence of calculus", "3Blue1Brown", "Beautiful visual intro to limits, derivatives and integrals.", ["calculus", "limits", "continuity", "derivatives", "integration"]),
  yt("9vKqVkMQHKk", "The paradox of the derivative", "3Blue1Brown", "What a derivative really means.", ["derivatives", "differentiation", "derivative", "limits", "rules"]),
  yt("S0_qX4VJhMQ", "Derivative formulas through geometry", "3Blue1Brown", "Why the power rule works, visually.", ["differentiation", "derivative", "rules", "power"]),
  yt("YG15m2VwSjA", "Visualizing the chain rule and product rule", "3Blue1Brown", "Chain rule and product rule made intuitive.", ["differentiation", "rules", "chain", "product", "applications", "derivatives"]),
  yt("AXqhWeUEtQU", "Partial derivatives, introduction", "Khan Academy", "Short intro to partial derivatives.", ["derivatives", "applications", "optimization"]),
  yt("rfG8ce4nNh0", "Integration and the fundamental theorem of calculus", "3Blue1Brown", "Integrals as area and the link to derivatives.", ["integration", "integrals", "definite", "area", "techniques"]),
  yt("p_di4Zn4wz4", "Differential equations, a tourist's guide", "3Blue1Brown", "What ODEs are and how to think about them.", ["differential", "equations", "odes", "ode", "first", "order", "ordinary"]),
  yt("Ip3X9LOh2dk", "The determinant", "3Blue1Brown", "What the determinant measures, geometrically.", ["matrices", "determinants", "determinant", "matrix", "inverses"]),
  yt("kYB8IZa5AuE", "Linear transformations and matrices", "3Blue1Brown", "Matrices as transformations of space.", ["matrices", "matrix", "linear", "transformations"]),
  yt("fNk_zzaMoSs", "Vectors | Essence of linear algebra", "3Blue1Brown", "The foundation for matrices and linear algebra.", ["vectors", "matrices", "linear"]),
];

const words = (s: string) => s.toLowerCase().match(/[a-z]+/g)?.filter((w) => w.length > 2) ?? [];

function searchCard(topic: string, course: string, i: number): Video {
  const q = `${topic} ${i === 0 ? "explained" : i === 1 ? "lecture" : "tutorial"} ${course}`.trim();
  return {
    id: `search:${q}`,
    title: `${topic}: ${i === 0 ? "explained" : i === 1 ? "full lecture" : "worked examples"}`,
    channel: "YouTube search",
    description: `Opens YouTube results for “${q}”.`,
    url: `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`,
    thumbnail: null,
  };
}

/** Up to `count` videos for a topic, skipping `exclude` ids (used for "alternative videos"). */
export async function videosFor(topic: string, course: string, count = 3, exclude: string[] = []): Promise<Video[]> {
  const key = process.env.YOUTUBE_API_KEY;
  if (key) {
    try {
      const params = new URLSearchParams({
        part: "snippet",
        type: "video",
        maxResults: String(count + exclude.length + 2),
        q: `${topic} ${course} tutorial`,
        safeSearch: "strict",
        relevanceLanguage: "en",
        videoEmbeddable: "true",
        key,
      });
      const res = await fetch(`https://www.googleapis.com/youtube/v3/search?${params}`, { next: { revalidate: 86400 } });
      if (res.ok) {
        const data = (await res.json()) as {
          items: { id: { videoId: string }; snippet: { title: string; channelTitle: string; description: string; thumbnails: { medium?: { url: string } } } }[];
        };
        const vids = data.items
          .filter((i) => i.id.videoId && !exclude.includes(i.id.videoId))
          .slice(0, count)
          .map((i) => ({
            id: i.id.videoId,
            title: i.snippet.title,
            channel: i.snippet.channelTitle,
            description: i.snippet.description,
            url: `https://www.youtube.com/watch?v=${i.id.videoId}`,
            thumbnail: i.snippet.thumbnails.medium?.url ?? null,
          }));
        if (vids.length) return vids;
      }
    } catch (e) {
      console.warn("[videos] YouTube API failed, using built-in list", e);
    }
  }

  const tw = new Set(words(topic));
  const ranked = POOL.map((p) => ({ v: p.video, s: p.tags.filter((t) => tw.has(t)).length }))
    .filter((r) => r.s > 0 && !exclude.includes(r.v.id))
    .sort((a, b) => b.s - a.s)
    .map((r) => r.v);
  const out: Video[] = ranked.slice(0, count);
  let i = 0;
  while (out.length < count) {
    const card = searchCard(topic, course, i++);
    if (!exclude.includes(card.id)) out.push(card);
    if (i > 5) break;
  }
  return out;
}
