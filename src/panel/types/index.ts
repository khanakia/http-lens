export interface Header {
  name: string;
  value: string;
}

export interface GraphQLInfo {
  operationName: string | null;
  query: string;
  variables: Record<string, unknown> | null;
  isIntrospection: boolean;
}

export interface NetworkRequest {
  id: string;
  url: string;
  method: string;
  status: number;
  statusText: string;
  timestamp: number;
  duration: number;
  size: number;
  mimeType: string;
  requestHeaders: Header[];
  responseHeaders: Header[];
  requestBody: string | null;
  responseBody: string | null;
  graphql: GraphQLInfo | null;
  isReplay: boolean;
  originalRequestId: string | null;
}

export interface FilterState {
  search: string;
  method: string | null;
  statusRange: string | null;
  type: "all" | "graphql" | "rest";
  domain: string; // e.g. "api.example.com" to include, "-cdn.example.com" to exclude
}

export type DetailTab =
  | "headers"
  | "request"
  | "response"
  | "raw"
  | "graphql"
  | "replay";
