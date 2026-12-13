import type { Room } from "./room";
export interface RoomRepository {
  get(code: string): Promise<Room | undefined>;
  save(room: Room): Promise<void>;
  delete(code: string): Promise<void>;
}
export class MemoryRoomRepository implements RoomRepository {
  private rooms = new Map<string, Room>();
  async get(code: string) {
    return this.rooms.get(code);
  }
  async save(room: Room) {
    this.rooms.set(room.code, room);
  }
  async delete(code: string) {
    this.rooms.delete(code);
  }
}
export class Serial {
  private pending = new Map<string, Promise<void>>();
  async run(key: string, job: () => Promise<void>) {
    const before = this.pending.get(key);
    let release!: () => void;
    const current = new Promise<void>((resolve) => {
      release = resolve;
    });
    this.pending.set(key, current);
    await before;
    try {
      await job();
    } finally {
      release();
      if (this.pending.get(key) === current) this.pending.delete(key);
    }
  }
}
