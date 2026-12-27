import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useDocumentStore } from '@/store/use-document-store';

const reset = () => {
    useDocumentStore.setState({
        documents: {},
        currentDocumentId: null,
    });
};

describe('useDocumentStore', () => {
    beforeEach(() => {
        localStorage.clear();
        reset();
        vi.useRealTimers();
    });

    it('creates a document with one empty paragraph block', () => {
        const id = useDocumentStore.getState().createDocument('My offers');
        const doc = useDocumentStore.getState().documents[id];
        expect(doc.title).toBe('My offers');
        expect(doc.blocks).toHaveLength(1);
        expect(doc.blocks[0].type).toBe('paragraph');
        expect(useDocumentStore.getState().currentDocumentId).toBe(id);
    });

    it('ignores updates for unknown documents instead of creating partial ones', () => {
        useDocumentStore.getState().updateDocument('missing', { title: 'ghost' });
        expect(useDocumentStore.getState().documents['missing']).toBeUndefined();
    });

    it('bumps updatedAt when blocks change', () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
        const id = useDocumentStore.getState().createDocument('Doc');
        const before = useDocumentStore.getState().documents[id].updatedAt;

        vi.setSystemTime(new Date('2026-01-02T00:00:00Z'));
        useDocumentStore.getState().addBlock(id, 'heading-1');
        const after = useDocumentStore.getState().documents[id].updatedAt;

        expect(after).toBeGreaterThan(before);
    });

    it('inserts a block after the given block', () => {
        const id = useDocumentStore.getState().createDocument('Doc');
        const first = useDocumentStore.getState().documents[id].blocks[0];
        useDocumentStore.getState().addBlock(id, 'heading-2', first.id);
        const blocks = useDocumentStore.getState().documents[id].blocks;
        expect(blocks[1].type).toBe('heading-2');
    });

    it('appends at the end when the reference block does not exist', () => {
        const id = useDocumentStore.getState().createDocument('Doc');
        useDocumentStore.getState().addBlock(id, 'divider', 'no-such-block');
        const blocks = useDocumentStore.getState().documents[id].blocks;
        expect(blocks[blocks.length - 1].type).toBe('divider');
    });

    it('deletes and reorders blocks', () => {
        const id = useDocumentStore.getState().createDocument('Doc');
        const store = useDocumentStore.getState();
        store.addBlock(id, 'heading-1');
        store.addBlock(id, 'heading-2');
        let blocks = useDocumentStore.getState().documents[id].blocks;
        const [a, , c] = blocks;

        useDocumentStore.getState().reorderBlocks(id, c.id, a.id);
        blocks = useDocumentStore.getState().documents[id].blocks;
        expect(blocks[0].id).toBe(c.id);

        useDocumentStore.getState().deleteBlock(id, c.id);
        expect(useDocumentStore.getState().documents[id].blocks.some(b => b.id === c.id)).toBe(false);
    });

    it('persists under a versioned key', () => {
        useDocumentStore.getState().createDocument('Saved');
        const raw = localStorage.getItem('offradar-storage');
        expect(raw).toBeTruthy();
        expect(JSON.parse(raw as string).version).toBe(1);
    });
});
