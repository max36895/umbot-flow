import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import PropertiesPanel from '../components/Properties/PropertiesPanel';
import useFlowStore from '../store/flowStore';
import useUiStore from '../store/uiStore';
import { setLocale } from '../i18n';

const originalWidth = window.innerWidth;

beforeEach(() => {
    vi.useFakeTimers();
    window.innerWidth = 390;
    useFlowStore.setState({ nodes: [], edges: [] });
    useUiStore.setState({ selectedNodeId: null, propertiesPanelMode: 'docked' });
    setLocale('en');
});

afterEach(() => {
    window.innerWidth = originalWidth;
    vi.useRealTimers();
});

describe('PropertiesPanel: компактный экран', () => {
    it('не занимает место без выбранного блока', () => {
        const { container } = render(<PropertiesPanel />);
        expect(container).toBeEmptyDOMElement();
    });

    it.each(['docked', 'floating'] as const)(
        'редактирует блок поверх холста независимо от режима %s',
        (mode) => {
            const id = useFlowStore.getState().addNode('command', { x: 0, y: 0 });
            useUiStore.setState({ selectedNodeId: id, propertiesPanelMode: mode });
            render(<PropertiesPanel />);
            expect(screen.getByRole('dialog', { name: 'Command' })).toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', { name: 'Close' }));
            act(() => {
                vi.advanceTimersByTime(150);
            });
            expect(useUiStore.getState().selectedNodeId).toBeNull();
            expect(useUiStore.getState().propertiesPanelMode).toBe(mode);
            expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
            expect(useFlowStore.getState().nodes).toHaveLength(1);
        },
    );
});
