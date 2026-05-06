/**
 * 事件优先级队列
 * 基于timestamp的最小堆实现
 */

import type { SimulationEvent } from './Event.js';

export class EventQueue {
  private heap: SimulationEvent[] = [];

  /**
   * 获取队列大小
   */
  size(): number {
    return this.heap.length;
  }

  /**
   * 检查队列是否为空
   */
  isEmpty(): boolean {
    return this.heap.length === 0;
  }

  /**
   * 入队事件（按timestamp小根堆排序）
   */
  enqueue(event: SimulationEvent): void {
    this.heap.push(event);
    this.bubbleUp(this.heap.length - 1);
  }

  /**
   * 出队最小事件
   */
  dequeue(): SimulationEvent | null {
    if (this.isEmpty()) {
      return null;
    }

    const min = this.heap[0];
    const last = this.heap.pop();

    if (!this.isEmpty() && last !== undefined) {
      this.heap[0] = last;
      this.bubbleDown(0);
    }

    return min;
  }

  /**
   * 查看最小事件（不移除）
   */
  peek(): SimulationEvent | null {
    return this.isEmpty() ? null : this.heap[0];
  }

  /**
   * 清空队列
   */
  clear(): void {
    this.heap = [];
  }

  /**
   * 上浮操作
   */
  private bubbleUp(index: number): void {
    while (index > 0) {
      const parentIndex = Math.floor((index - 1) / 2);
      if (this.heap[parentIndex].timestamp <= this.heap[index].timestamp) {
        break;
      }
      [this.heap[parentIndex], this.heap[index]] = [this.heap[index], this.heap[parentIndex]];
      index = parentIndex;
    }
  }

  /**
   * 下沉操作
   */
  private bubbleDown(index: number): void {
    const length = this.heap.length;
    while (true) {
      const leftChild = 2 * index + 1;
      const rightChild = 2 * index + 2;
      let smallest = index;

      if (leftChild < length && this.heap[leftChild].timestamp < this.heap[smallest].timestamp) {
        smallest = leftChild;
      }
      if (rightChild < length && this.heap[rightChild].timestamp < this.heap[smallest].timestamp) {
        smallest = rightChild;
      }

      if (smallest === index) {
        break;
      }

      [this.heap[index], this.heap[smallest]] = [this.heap[smallest], this.heap[index]];
      index = smallest;
    }
  }
}
