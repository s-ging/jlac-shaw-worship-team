import type { ParamMatcher } from '@sveltejs/kit'

/** `/2027-01-03` opens that Sunday. */
export const match = ((param: string) => /^\d{4}-\d{2}-\d{2}$/.test(param)) satisfies ParamMatcher
