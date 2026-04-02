import type { GraphQLInfo } from "../types";

export function detectGraphQL(
  url: string,
  body: string | null
): GraphQLInfo | null {
  const isGraphQLUrl = /\/graphql/i.test(url);

  if (!body && !isGraphQLUrl) return null;

  if (body) {
    try {
      const parsed = JSON.parse(body);

      // Single query
      if (parsed.query && typeof parsed.query === "string") {
        return {
          operationName: parsed.operationName || extractOperationName(parsed.query),
          query: parsed.query,
          variables: parsed.variables || null,
          isIntrospection: isIntrospectionQuery(parsed.query),
        };
      }

      // Batched queries
      if (Array.isArray(parsed) && parsed[0]?.query) {
        const first = parsed[0];
        return {
          operationName:
            first.operationName ||
            extractOperationName(first.query) ||
            `Batch (${parsed.length})`,
          query: parsed.map((q: { query: string }) => q.query).join("\n\n---\n\n"),
          variables: first.variables || null,
          isIntrospection: parsed.some((q: { query: string }) =>
            isIntrospectionQuery(q.query)
          ),
        };
      }
    } catch {
      // Not JSON, not GraphQL
    }
  }

  return null;
}

function extractOperationName(query: string): string | null {
  const match = query.match(
    /(?:query|mutation|subscription)\s+(\w+)/
  );
  return match ? match[1] : null;
}

function isIntrospectionQuery(query: string): boolean {
  return query.includes("__schema") || query.includes("__type");
}
