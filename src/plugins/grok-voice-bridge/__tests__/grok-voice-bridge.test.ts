import { MenuMode } from '@app/engine/core/interfaces';
import { EventBus } from '@app/engine/events/event-bus';
import { EventBusEvent } from '@app/engine/events/event-bus-events';
import { GrokVoiceBridge } from '@app/plugins/grok-voice-bridge/grok-voice-bridge';
import { setupDefaultHtml } from '@test/environment/standard-env';
import { standardPluginSuite, websiteInit } from '@test/generic-tests';
import { vi } from 'vitest';

const resume = vi.fn().mockResolvedValue(undefined);

class MockAudioContext {
  state = 'suspended';
  resume = resume;
}

describe('GrokVoiceBridge', () => {
  let plugin: GrokVoiceBridge;

  beforeEach(() => {
    setupDefaultHtml();
    Object.defineProperty(window, 'isSecureContext', { value: true, writable: true, configurable: true });
    Object.defineProperty(window, 'AudioContext', { value: MockAudioContext, writable: true, configurable: true });
    resume.mockClear();
    plugin = new GrokVoiceBridge();
  });

  standardPluginSuite(GrokVoiceBridge, 'GrokVoiceBridge');

  test('injects the overlay container on uiManagerInit', () => {
    websiteInit(plugin);

    expect(document.getElementById(GrokVoiceBridge.OVERLAY_ID)).not.toBeNull();
    expect(document.getElementById(GrokVoiceBridge.OPERATOR_ID)).not.toBeNull();
    expect(document.getElementById(GrokVoiceBridge.GROK_ID)).not.toBeNull();
    expect(document.getElementById(GrokVoiceBridge.TOOL_ID)).not.toBeNull();
  });

  test('click in a secure context resumes AudioContext and selects the icon', () => {
    websiteInit(plugin);

    expect(() => EventBus.getInstance().emit(EventBusEvent.bottomMenuClick, plugin.bottomIconElementName)).not.toThrow();
    expect(resume).toHaveBeenCalled();
    expect(plugin.isMenuButtonActive).toBe(true);
    expect(plugin.getAudioContext()).toBeInstanceOf(MockAudioContext);

    expect(() => EventBus.getInstance().emit(EventBusEvent.bottomMenuClick, plugin.bottomIconElementName)).not.toThrow();
    expect(plugin.isMenuButtonActive).toBe(false);
  });

  test('click in an insecure context does not throw', () => {
    Object.defineProperty(window, 'isSecureContext', { value: false, writable: true, configurable: true });
    settingsManager.offlineMode = false;
    plugin.shakeBottomIcon = vi.fn();

    websiteInit(plugin);

    expect(() => EventBus.getInstance().emit(EventBusEvent.bottomMenuClick, plugin.bottomIconElementName)).not.toThrow();
    expect(resume).not.toHaveBeenCalled();
    expect(plugin.shakeBottomIcon).toHaveBeenCalled();
    expect(plugin.isMenuButtonActive).toBe(false);
  });

  test('exposes Voice in the Tools menu', () => {
    const config = plugin.getBottomIconConfig();

    expect(config.label).toBe('Voice');
    expect(config.elementName).toBe('grok-voice-bridge-bottom-icon');
    expect(config.menuMode).toEqual([MenuMode.TOOLS, MenuMode.ALL]);
  });
});
