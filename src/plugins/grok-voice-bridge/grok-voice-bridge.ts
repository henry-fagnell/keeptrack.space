import { MenuMode } from '@app/engine/core/interfaces';
import { EventBus } from '@app/engine/events/event-bus';
import { EventBusEvent } from '@app/engine/events/event-bus-events';
import { IBottomIconConfig } from '@app/engine/plugins/core/plugin-capabilities';
import { html } from '@app/engine/utils/development/formatter';
import { errorManagerInstance } from '@app/engine/utils/errorManager';
import { getEl } from '@app/engine/utils/get-el';
import microphonePng from '@public/img/icons/microphone.png';
import { KeepTrackPlugin } from '../../engine/plugins/base-plugin';
import './grok-voice-bridge.css';

export class GrokVoiceBridge extends KeepTrackPlugin {
  readonly id = 'GrokVoiceBridge';
  dependencies_ = [];

  static readonly OVERLAY_ID = 'grok-voice-overlay';
  static readonly OPERATOR_ID = 'grok-voice-operator';
  static readonly GROK_ID = 'grok-voice-grok';
  static readonly TOOL_ID = 'grok-voice-tool';

  // Bridge to onBottomIconClick until base class wires up component callbacks
  bottomIconCallback = (): void => {
    this.onBottomIconClick();
  };

  private isCompatibilityIssue_ = false;
  private audioContext_: AudioContext | null = null;

  getBottomIconConfig(): IBottomIconConfig {
    return {
      elementName: 'grok-voice-bridge-bottom-icon',
      label: 'Voice',
      image: microphonePng,
      menuMode: [MenuMode.TOOLS, MenuMode.ALL],
    };
  }

  addHtml(): void {
    super.addHtml();

    EventBus.getInstance().on(EventBusEvent.uiManagerInit, () => {
      const wrapper = document.createElement('div');

      wrapper.id = GrokVoiceBridge.OVERLAY_ID;
      wrapper.classList.add('start-hidden');
      wrapper.innerHTML = html`
        <div class="grok-voice-overlay-field">
          <span class="grok-voice-overlay-label">Operator</span>
          <span id="${GrokVoiceBridge.OPERATOR_ID}"></span>
        </div>
        <div class="grok-voice-overlay-field">
          <span class="grok-voice-overlay-label">Grok</span>
          <span id="${GrokVoiceBridge.GROK_ID}"></span>
        </div>
        <div class="grok-voice-overlay-field">
          <span class="grok-voice-overlay-label">Tool</span>
          <span id="${GrokVoiceBridge.TOOL_ID}"></span>
        </div>
      `;
      getEl('ui-wrapper')?.appendChild(wrapper);
    });
  }

  addJs(): void {
    super.addJs();

    EventBus.getInstance().on(EventBusEvent.uiManagerOnReady, () => {
      if (!window.isSecureContext && !settingsManager.offlineMode) {
        this.isCompatibilityIssue_ = true;
        this.setBottomIconToDisabled();
      }
    });
  }

  onBottomIconClick(): void {
    if (this.isCompatibilityIssue_) {
      const isInsecureContext = !window.isSecureContext && !settingsManager.offlineMode;

      errorManagerInstance.warn(isInsecureContext ? 'Voice is unavailable outside a secure context.' : 'Voice is unavailable.');
      this.shakeBottomIcon();

      return;
    }

    try {
      this.resumeAudioContext_();
      getEl(GrokVoiceBridge.OVERLAY_ID, true)?.classList.toggle('start-hidden', !this.isMenuButtonActive);
    } catch {
      errorManagerInstance.warn('Voice is unavailable.');
      this.setBottomIconToDisabled();
      this.shakeBottomIcon();
      this.isCompatibilityIssue_ = true;
      getEl(GrokVoiceBridge.OVERLAY_ID, true)?.classList.add('start-hidden');
    }
  }

  getAudioContext(): AudioContext | null {
    return this.audioContext_;
  }

  /**
   * Must run inside a user gesture so browsers allow AudioContext.resume().
   */
  private resumeAudioContext_(): void {
    const AudioContextCtor = window.AudioContext ?? window.webkitAudioContext;

    if (!AudioContextCtor) {
      return;
    }

    this.audioContext_ ??= new AudioContextCtor();
    void this.audioContext_.resume();
  }
}
