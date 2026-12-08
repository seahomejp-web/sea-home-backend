declare module 'node-fetch' {
  interface RequestInfo {
    url: string | URL;
  }
  
  interface RequestInit {
    method?: string;
    headers?: Record<string, string>;
    body?: string | Buffer;
    [key: string]: any;
  }
  
  interface Response {
    ok: boolean;
    status: number;
    statusText: string;
    json(): Promise<any>;
    text(): Promise<string>;
    [key: string]: any;
  }
  
  function fetch(
    url: string | URL,
    init?: RequestInit
  ): Promise<Response>;
  
  export = fetch;
}

