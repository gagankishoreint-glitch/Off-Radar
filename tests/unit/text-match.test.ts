import { describe, it, expect } from 'vitest';
import { containsTerm, countTerm } from '@/lib/text-match';

describe('text-match', () => {
    it('matches whole terms only', () => {
        expect(containsTerm('worked on digital products', 'git')).toBe(false);
        expect(containsTerm('used git daily', 'git')).toBe(true);
    });

    it('is case-insensitive', () => {
        expect(containsTerm('Built with REACT', 'react')).toBe(true);
    });

    it('handles regex metacharacters without throwing', () => {
        expect(() => containsTerm('c++ and node.js', 'c++')).not.toThrow();
        expect(containsTerm('Strong C++ skills', 'C++')).toBe(true);
        expect(containsTerm('Node.js backend', 'Node.js')).toBe(true);
        expect(containsTerm('Nodexjs backend', 'Node.js')).toBe(false);
    });

    it('counts occurrences', () => {
        expect(countTerm('sql, sql and more SQL', 'sql')).toBe(3);
        expect(countTerm('nothing here', 'python')).toBe(0);
    });

    it('ignores blank terms', () => {
        expect(countTerm('anything', '   ')).toBe(0);
        expect(containsTerm('anything', '')).toBe(false);
    });
});
