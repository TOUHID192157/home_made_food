export type ApiError = { code: string; message: string }
export type ApiResult<T> = { data: T; error: null } | { data: null; error: ApiError }
