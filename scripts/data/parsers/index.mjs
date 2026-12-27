import { parser as leetcodeCompensation } from './leetcode-compensation.mjs';

// Register parsers by id. A source in sources.json refers to one of these ids.
export const parsers = {
    [leetcodeCompensation.id]: leetcodeCompensation,
};
