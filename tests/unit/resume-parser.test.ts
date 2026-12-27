import { describe, it, expect } from 'vitest';
import { analyzeResume } from '@/lib/resume-parser';

const resume = `
Education: B.Tech Computer Science, University of Somewhere. Bachelor of Technology.
Experience: Software Engineer at Acme, built REST APIs in Node.js and C++. Improved latency by 40%.
Projects: Built a digital tools dashboard using React and TypeScript.
Skills: Git, SQL, Docker.
`;

describe('analyzeResume', () => {
    it('does not throw on keywords with regex metacharacters', () => {
        expect(() => analyzeResume(resume, '', ['C++', 'Node.js', 'C#'])).not.toThrow();
    });

    it('finds whole-term keywords and reports the rest as missing', () => {
        const result = analyzeResume(resume, '', ['C++', 'Node.js', 'Python', 'git']);
        expect(result.foundKeywords).toEqual(expect.arrayContaining(['C++', 'Node.js', 'git']));
        expect(result.missingKeywords).toContain('Python');
    });

    it('does not match a keyword inside a longer word', () => {
        // "git" appears only inside "digital"
        const text = 'Built a digital product with React.';
        const result = analyzeResume(text, '', ['git']);
        expect(result.foundKeywords).not.toContain('git');
    });

    it('detects a project section and a role title', () => {
        const result = analyzeResume(resume, '', []);
        expect(result.projects.length).toBeGreaterThan(0);
        expect(result.experience.map(e => e.role)).toContain('Software engineer');
    });

    it('returns a score between 0 and 100', () => {
        const result = analyzeResume(resume, 'Acme', ['C++']);
        expect(result.score).toBeGreaterThanOrEqual(0);
        expect(result.score).toBeLessThanOrEqual(100);
    });
});
