import { getThermalLevel, type PhysicsStepEvents } from './physics';
import { DS, N, getCornerNameAt } from './trackData';
import type { CarState } from './types';

export interface RadioMessage {
  id: number;
  speaker: 'engineer' | 'driver';
  speakerLabel: string;
  text: string;
  priority: 'normal' | 'warning' | 'positive';
}

interface QueuedExchange {
  engineerText: string;
  driverText?: string;
  priority: 'normal' | 'warning' | 'positive';
}

export class PitRadioManager {
  private msgId = 0;
  private current: RadioMessage | null = null;
  private displayTimer = 0;
  private pendingReply: { text: string; priority: 'normal' | 'warning' | 'positive'; delay: number } | null = null;
  private cooldowns = new Map<string, number>();
  private globalCooldown = 0;
  private wasOffTrack = false;
  private wasLocked = false;
  private raceStarted = false;

  reset(): void {
    this.current = null;
    this.displayTimer = 0;
    this.pendingReply = null;
    this.cooldowns.clear();
    this.globalCooldown = 0;
    this.wasOffTrack = false;
    this.wasLocked = false;
    this.raceStarted = false;
  }

  triggerRaceStart(driverName: string): RadioMessage | null {
    if (this.raceStarted) return this.current;
    this.raceStarted = true;
    return this.enqueue(
      'start',
      {
        engineerText: 'Radio check. Everything looks good. Get ready.',
        driverText: "Copy. Let's have a good race.",
        priority: 'normal',
      },
      10,
      true,
      driverName,
    );
  }

  triggerQuickCall(
    key: string,
    engineerText: string,
    driverText: string | undefined,
    priority: 'normal' | 'warning' | 'positive',
    driverName: string,
  ): RadioMessage | null {
    return this.enqueue(key, { engineerText, driverText, priority }, 6, true, driverName);
  }

  triggerRetire(driverName: string): RadioMessage | null {
    this.cooldowns.delete('retire');
    this.globalCooldown = 0;
    this.current = null;
    this.pendingReply = null;
    return this.enqueue(
      'retire',
      {
        engineerText: 'Box, box. Retire the car this lap. Copy?',
        driverText: 'Copy. Boxing to retire the car. Tough session.',
        priority: 'warning',
      },
      1,
      true,
      driverName,
    );
  }

  update(
    dt: number,
    car: CarState,
    events: PhysicsStepEvents | null,
    driverName: string,
    isPurpleSector: boolean,
  ): RadioMessage | null {
    if (this.globalCooldown > 0) this.globalCooldown = Math.max(0, this.globalCooldown - dt);
    for (const [k, v] of this.cooldowns) {
      if (v <= dt) this.cooldowns.delete(k);
      else this.cooldowns.set(k, v - dt);
    }

    if (this.displayTimer > 0) {
      this.displayTimer = Math.max(0, this.displayTimer - dt);
      if (this.displayTimer === 0 && !this.pendingReply) {
        this.current = null;
      }
    }

    if (this.pendingReply) {
      this.pendingReply.delay -= dt;
      if (this.pendingReply.delay <= 0) {
        const reply = this.pendingReply;
        this.pendingReply = null;
        this.current = {
          id: ++this.msgId,
          speaker: 'driver',
          speakerLabel: driverName,
          text: reply.text,
          priority: reply.priority,
        };
        this.displayTimer = 2.8;
      }
    }

    // Critical event checks
    if (events?.hitWall) {
      return this.enqueue(
        'crash',
        {
          engineerText: "Are you okay? Let us know the car's condition.",
          driverText: "I'm okay. The car took a hit on the barrier.",
          priority: 'warning',
        },
        8,
        true,
        driverName,
      );
    }

    if (events?.newBestLap) {
      return this.enqueue(
        'bestlap',
        {
          engineerText: "That's a new personal best. Excellent lap!",
          driverText: 'Great work, everyone.',
          priority: 'positive',
        },
        8,
        true,
        driverName,
      );
    }

    if (events?.lapCompleted != null && !events.newBestLap) {
      return this.enqueue(
        'lapdone',
        {
          engineerText: 'Clean lap on the board. Keep building rhythm.',
          driverText: 'Copy. Pushing on.',
          priority: 'normal',
        },
        8,
        false,
        driverName,
      );
    }

    if (events?.sectorCompleted != null) {
      if (isPurpleSector) {
        return this.enqueue(
          'purple',
          {
            engineerText: "Purple sector! That's great pace.",
            driverText: "Nice. Let's keep pushing.",
            priority: 'positive',
          },
          7,
          true,
          driverName,
        );
      }
    }

    // Off-track transition
    const offTrackNow = car.surface === 'grass';
    if (offTrackNow && !this.wasOffTrack && car.v > 12) {
      this.wasOffTrack = true;
      return this.enqueue(
        'offtrack',
        {
          engineerText: "You're off track. Watch the grass and bring it back safely.",
          driverText: "Copy. I've lost some time.",
          priority: 'warning',
        },
        9,
        true,
        driverName,
      );
    }
    if (!offTrackNow) this.wasOffTrack = false;

    // Wheel lockup transition
    if (car.locked && !this.wasLocked && car.v > 18) {
      this.wasLocked = true;
      return this.enqueue(
        'lockup',
        {
          engineerText: "Careful on the brakes. You're locking up.",
          driverText: 'Yeah, I felt that.',
          priority: 'warning',
        },
        8,
        true,
        driverName,
      );
    }
    if (!car.locked) this.wasLocked = false;

    // Approaching major braking zone
    if (this.globalCooldown <= 0) {
      const seg = Math.floor(car.s / DS) % N;
      const thermal = getThermalLevel(seg, car.v);
      const corner = getCornerNameAt(car.s + 95);
      if (thermal === 2 && corner && car.v > 55) {
        return this.enqueue(
          `brake-${corner}`,
          {
            engineerText: `Heavy braking into ${corner}. Watch the entry.`,
            driverText: 'Understood. Keeping it clean.',
            priority: 'normal',
          },
          18,
          false,
          driverName,
        );
      }

      if (car.v > 14 && car.v < 30 && car.throttle > 0.7 && car.slip > 0.35) {
        return this.enqueue(
          'exit',
          {
            engineerText: 'Focus on the exit. Get the power down smoothly.',
            priority: 'normal',
          },
          14,
          false,
          driverName,
        );
      }
    }

    return this.current;
  }

  private enqueue(
    key: string,
    exchange: QueuedExchange,
    keyCooldown: number,
    override: boolean,
    driverName: string,
  ): RadioMessage | null {
    if (this.cooldowns.has(key)) return this.current;
    if (!override && (this.current !== null || this.globalCooldown > 0)) return this.current;

    void driverName;
    this.cooldowns.set(key, keyCooldown);
    this.globalCooldown = override ? 3.5 : 6.0;
    this.current = {
      id: ++this.msgId,
      speaker: 'engineer',
      speakerLabel: 'Race Engineer',
      text: exchange.engineerText,
      priority: exchange.priority,
    };
    this.displayTimer = exchange.driverText ? 2.6 : 3.2;
    this.pendingReply = exchange.driverText
      ? { text: exchange.driverText, priority: exchange.priority, delay: 2.2 }
      : null;
    return this.current;
  }
}
