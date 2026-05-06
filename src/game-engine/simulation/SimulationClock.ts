/**
 * 仿真时钟
 * 管理离散事件仿真的全局时间
 */

export class SimulationClock {
  private currentTime: number = 0;

  /**
   * 获取当前仿真时间
   */
  getCurrentTime(): number {
    return this.currentTime;
  }

  /**
   * 推进到指定时间
   */
  advanceTo(time: number): void {
    if (time < this.currentTime) {
      throw new Error(`Cannot advance backwards: current=${this.currentTime}, target=${time}`);
    }
    this.currentTime = time;
  }

  /**
   * 推进指定时间增量
   */
  advanceBy(delta: number): void {
    if (delta < 0) {
      throw new Error(`Cannot advance by negative delta: ${delta}`);
    }
    this.currentTime += delta;
  }

  /**
   * 重置时钟
   */
  reset(): void {
    this.currentTime = 0;
  }
}
