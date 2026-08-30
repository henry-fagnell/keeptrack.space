import { MenuMode } from '@app/engine/core/interfaces';
import { EventBus } from '@app/engine/events/event-bus';
import { EventBusEvent } from '@app/engine/events/event-bus-events';
import { errorManagerInstance } from '@app/engine/utils/errorManager';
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

  const stubAudioContext = (Ctor: unknown = MockAudioContext) => {
    Object.defineProperty(window, 'AudioContext', {
      configurable: true,
      writable: true,
      value: Ctor,
    });
    Object.defineProperty(window, 'webkitAudioContext', {
      configurable: true,
      writable: true,
      value: undefined,
    });
  };

  const initPlugin = () => {
    websiteInit(plugin);
    stubAudioContext();
  };

  beforeEach(() => {
    setupDefaultHtml();
    EventBus.getInstance().unregisterAllEvents();
    Object.defineProperty(window, 'isSecureContext', { value: true, writable: true, configurable: true });
    stubAudioContext();
    resume.mockClear();
    plugin = new GrokVoiceBridge();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  standardPluginSuite(GrokVoiceBridge, 'GrokVoiceBridge');

  test('injects the overlay container on uiManagerInit', () => {
    initPlugin();

    const overlay = document.getElementById(GrokVoiceBridge.OVERLAY_ID);

    expect(overlay).not.toBeNull();
    expect(overlay?.classList.contains('start-hidden')).toBe(true);
    expect(document.getElementById(GrokVoiceBridge.OPERATOR_ID)).not.toBeNull();
    expect(document.getElementById(GrokVoiceBridge.GROK_ID)).not.toBeNull();
    expect(document.getElementById(GrokVoiceBridge.TOOL_ID)).not.toBeNull();
  });

  test('click in a secure context resumes AudioContext and selects the icon', () => {
    initPlugin();

    expect(() => EventBus.getInstance().emit(EventBusEvent.bottomMenuClick, plugin.bottomIconElementName)).not.toThrow();
    expect(resume).toHaveBeenCalled();
    expect(plugin.isMenuButtonActive).toBe(true);
    expect(plugin.getAudioContext()).toBeInstanceOf(MockAudioContext);
    expect(document.getElementById(GrokVoiceBridge.OVERLAY_ID)?.classList.contains('start-hidden')).toBe(false);

    expect(() => EventBus.getInstance().emit(EventBusEvent.bottomMenuClick, plugin.bottomIconElementName)).not.toThrow();
    expect(plugin.isMenuButtonActive).toBe(false);
    expect(document.getElementById(GrokVoiceBridge.OVERLAY_ID)?.classList.contains('start-hidden')).toBe(true);
  });

  test('click in an insecure context does not throw', () => {
    Object.defineProperty(window, 'isSecureContext', { value: false, writable: true, configurable: true });
    settingsManager.offlineMode = false;
    plugin.shakeBottomIcon = vi.fn();

    initPlugin();
    settingsManager.offlineMode = false;

    expect(() => EventBus.getInstance().emit(EventBusEvent.bottomMenuClick, plugin.bottomIconElementName)).not.toThrow();
    expect(resume).not.toHaveBeenCalled();
    expect(plugin.shakeBottomIcon).toHaveBeenCalled();
    expect(plugin.isMenuButtonActive).toBe(false);
    expect(document.getElementById(GrokVoiceBridge.OVERLAY_ID)?.classList.contains('start-hidden')).toBe(true);
  });

  test('audio failure keeps a generic warning on later clicks', () => {
    websiteInit(plugin);
    stubAudioContext(function ThrowingAudioContext() {
      throw new Error('audio');
    });
    const warnSpy = vi.spyOn(errorManagerInstance, 'warn').mockImplementation(() => undefined);

    expect(() => EventBus.getInstance().emit(EventBusEvent.bottomMenuClick, plugin.bottomIconElementName)).not.toThrow();
    expect(warnSpy).toHaveBeenCalledWith('Voice is unavailable.');
    expect(document.getElementById(GrokVoiceBridge.OVERLAY_ID)?.classList.contains('start-hidden')).toBe(true);

    expect(() => EventBus.getInstance().emit(EventBusEvent.bottomMenuClick, plugin.bottomIconElementName)).not.toThrow();
    expect(warnSpy).toHaveBeenLastCalledWith('Voice is unavailable.');
    expect(warnSpy).not.toHaveBeenCalledWith('Voice is unavailable outside a secure context.');

    warnSpy.mockRestore();
  });

  test('exposes Voice in the Tools menu', () => {
    const config = plugin.getBottomIconConfig();

    expect(config.label).toBe('Voice');
    expect(config.elementName).toBe('grok-voice-bridge-bottom-icon');
    expect(config.menuMode).toEqual([MenuMode.TOOLS, MenuMode.ALL]);
  });
});
