import type { WebMcpToolsProps } from './webmcp-tools';
import type { ConvexReactClient } from 'convex/react';

import { vi } from 'vitest';

// Loads the lazily imported tools up front so no test pays for the cold import.
import '@/features/webmcp/tools';
import { reportUnexpectedError } from '@/services/errors';
import { describe, expect, it, render, waitFor } from '@/test';

import { WebMcpTools } from './webmcp-tools';

vi.mock('@/services/errors', { spy: true });

interface Registration {
  name: string;
  signal: AbortSignal;
}

function createModelContext(
  register: (registration: Registration) => Promise<void> = () =>
    Promise.resolve()
) {
  const registrations: Registration[] = [];

  return {
    modelContext: {
      registerTool: (
        tool: { name: string },
        options: { signal: AbortSignal }
      ) => {
        const registration = { name: tool.name, signal: options.signal };

        registrations.push(registration);

        return register(registration);
      },
    } as unknown as WebMcpToolsProps['modelContext'],
    registrations,
  };
}

const baseProps = {
  mutate: (() =>
    Promise.resolve(null)) as unknown as ConvexReactClient['mutation'],
  navigate: () => {},
  query: (() => Promise.resolve(null)) as unknown as ConvexReactClient['query'],
  refreshLists: () => Promise.resolve(),
};

describe('WebMcpTools', () => {
  it('registers favorite and finished tools only while signed in', async () => {
    const { modelContext, registrations } = createModelContext();
    const names = () => registrations.map((entry) => entry.name);
    const view = render(
      <WebMcpTools
        {...baseProps}
        modelContext={modelContext}
        signedIn={false}
      />
    );

    await waitFor(() => {
      expect(names()).toEqual(['search_talks', 'open_talk']);
    });

    view.rerender(
      <WebMcpTools {...baseProps} modelContext={modelContext} signedIn />
    );

    await waitFor(() => {
      expect(names()).toEqual([
        'search_talks',
        'open_talk',
        'set_favorite',
        'set_finished',
      ]);
    });

    view.rerender(
      <WebMcpTools
        {...baseProps}
        modelContext={modelContext}
        signedIn={false}
      />
    );

    expect(
      registrations.map(({ name, signal }) => ({
        aborted: signal.aborted,
        name,
      }))
    ).toEqual([
      { aborted: false, name: 'search_talks' },
      { aborted: false, name: 'open_talk' },
      { aborted: true, name: 'set_favorite' },
      { aborted: true, name: 'set_finished' },
    ]);
  });

  it('reports a registration failure once', async () => {
    const failure = new Error('registerTool failed');
    const { modelContext } = createModelContext(() => Promise.reject(failure));

    render(
      <WebMcpTools
        {...baseProps}
        modelContext={modelContext}
        signedIn={false}
      />
    );

    await waitFor(() => {
      expect(reportUnexpectedError).toHaveBeenCalledTimes(1);
    });
    expect(reportUnexpectedError).toHaveBeenCalledWith(
      failure,
      expect.anything()
    );
  });

  it('does not report a failure that lands after unmount', async () => {
    const unmountedFailure = new Error('registration failed after unmount');
    const mountedFailure = new Error('registration failed while mounted');
    const unmounted = createDeferredModelContext();
    const mounted = createDeferredModelContext();
    const unmountedView = render(
      <WebMcpTools
        {...baseProps}
        modelContext={unmounted.modelContext}
        signedIn={false}
      />
    );

    render(
      <WebMcpTools
        {...baseProps}
        modelContext={mounted.modelContext}
        signedIn={false}
      />
    );

    await waitFor(() => {
      expect([
        unmounted.registrations.length,
        mounted.registrations.length,
      ]).toEqual([2, 2]);
    });
    unmountedView.unmount();

    // The mounted failure settles after the unmounted one, so its report
    // proves the unmounted handler already ran.
    unmounted.rejectAll(unmountedFailure);
    mounted.rejectAll(mountedFailure);

    await waitFor(() => {
      expect(reportUnexpectedError).toHaveBeenCalledWith(
        mountedFailure,
        expect.anything()
      );
    });
    expect(reportUnexpectedError).toHaveBeenCalledTimes(1);
  });
});

function createDeferredModelContext() {
  const rejections: ((error: Error) => void)[] = [];
  const context = createModelContext(() => {
    const { promise, reject } = Promise.withResolvers<undefined>();

    rejections.push(reject);

    return promise;
  });

  return {
    ...context,
    rejectAll(error: Error) {
      for (const reject of rejections) {
        reject(error);
      }
    },
  };
}
