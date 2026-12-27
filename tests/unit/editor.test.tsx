import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { BlockEditor } from '@/components/editor/block-editor';

const { addBlock } = vi.hoisted(() => ({ addBlock: vi.fn() }));

vi.mock('@/store/use-document-store', () => ({
    useDocumentStore: (selector: (state: unknown) => unknown) =>
        selector({
            documents: {
                'test-doc': { id: 'test-doc', title: 'Test Document', blocks: [] },
            },
            addBlock,
            updateBlock: vi.fn(),
            reorderBlocks: vi.fn(),
        }),
}));

describe('BlockEditor', () => {
    beforeEach(() => {
        addBlock.mockClear();
    });

    afterEach(() => {
        cleanup();
    });

    it('renders the document title', () => {
        render(<BlockEditor documentId="test-doc" />);
        expect(screen.getByText('Test Document')).toBeTruthy();
    });

    it('adds a paragraph block when the empty-state prompt is clicked', () => {
        render(<BlockEditor documentId="test-doc" />);
        fireEvent.click(screen.getByText(/Click to add a block/));
        expect(addBlock).toHaveBeenCalledWith('test-doc', 'paragraph');
    });
});
