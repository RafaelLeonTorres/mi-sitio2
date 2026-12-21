import { describe, expect, it } from 'vitest';
import { restoreColumnCase } from './column-case';

describe('restoreColumnCase', () => {
  it('devuelve las mayúsculas con las que se escribieron en el código', () => {
    expect(restoreColumnCase(['ordercount'], 'SELECT COUNT(*) AS OrderCount FROM Orders;')).toEqual(
      ['OrderCount'],
    );
    expect(restoreColumnCase(['name'], 'SELECT c.Name FROM Customers AS c;')).toEqual(['Name']);
    expect(restoreColumnCase(['ordercount'], 'SELECT [OrderCount] FROM Orders;')).toEqual([
      'OrderCount',
    ]);
    expect(restoreColumnCase(['name'], 'SELECT c."Name" FROM Customers AS c;')).toEqual(['Name']);
  });

  it('no cuenta los nombres que solo están en cadenas o comentarios', () => {
    expect(restoreColumnCase(['name'], "SELECT 'Name' AS x FROM Customers;")).toEqual(['name']);
    expect(restoreColumnCase(['name'], 'SELECT Id -- Name\nFROM Customers;')).toEqual(['name']);
  });

  it('deja como están las columnas que el código no nombra', () => {
    expect(restoreColumnCase(['total'], 'SELECT Id FROM Customers;')).toEqual(['total']);
    expect(restoreColumnCase(['?column?'], 'SELECT COUNT(*) FROM Customers;')).toEqual([
      '?column?',
    ]);
  });
});
