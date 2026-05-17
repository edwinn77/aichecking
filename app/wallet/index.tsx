import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, StyleSheet, Modal, TextInput, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { ArrowLeft, Wallet, ArrowDownLeft, ArrowUpRight, Clock, Plus, X, Landmark } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../../providers/AuthProvider';
import { getWalletBalance, getTransactionHistory, addTransaction } from '../../lib/services/walletService';
import type { WalletTransaction } from '../../lib/supabase-types';
import Animated, { FadeIn, FadeInDown, FadeInUp, SlideInBottom } from 'react-native-reanimated';

export default function WalletScreen() {
  const router = useRouter();
  const { user } = useAuth();
  
  const [balance, setBalance] = useState<number>(0);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [isTopUpVisible, setIsTopUpVisible] = useState(false);
  const [isWithdrawVisible, setIsWithdrawVisible] = useState(false);
  const [inputAmount, setInputAmount] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const loadWalletData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [bal, txs] = await Promise.all([
        getWalletBalance(user.id),
        getTransactionHistory(user.id)
      ]);
      setBalance(bal);
      setTransactions(txs);
    } catch (err) {
      console.error('Failed to load wallet data', err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadWalletData();
  }, [loadWalletData]);

  const formatDate = (dateString: string) => {
    const d = new Date(dateString);
    return d.toLocaleDateString('en-MY', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const handleAction = async (type: 'credit' | 'debit') => {
    const amount = parseFloat(inputAmount);
    if (isNaN(amount) || amount <= 0) {
      Alert.alert('Invalid Amount', 'Please enter a valid amount.');
      return;
    }

    if (type === 'debit' && amount > balance) {
      Alert.alert('Insufficient Balance', 'You do not have enough balance for this withdrawal.');
      return;
    }

    if (!user) return;

    setActionLoading(true);
    try {
      const description = type === 'credit' ? 'Wallet Top Up' : 'Wallet Withdrawal';
      const success = await addTransaction(user.id, amount, type, description);
      
      if (success) {
        Alert.alert('Success', `${type === 'credit' ? 'Top Up' : 'Withdrawal'} successful!`);
        setIsTopUpVisible(false);
        setIsWithdrawVisible(false);
        setInputAmount('');
        loadWalletData();
      } else {
        Alert.alert('Error', 'Transaction failed. Please try again.');
      }
    } catch (err) {
      console.error('Action failed', err);
      Alert.alert('Error', 'An unexpected error occurred.');
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <ArrowLeft size={24} color="#1a1c19" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>My Wallet</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Animated.View entering={FadeInDown.delay(100)} style={styles.balanceCard}>
          <View style={styles.balanceHeader}>
            <View style={styles.walletIconContainer}>
              <Wallet size={24} color="#fff" />
            </View>
            <Text style={styles.balanceLabel}>Available Balance</Text>
          </View>
          <Text style={styles.balanceAmount}>RM {Number(balance).toFixed(2)}</Text>
          
          <View style={styles.actionButtonsContainer}>
            <TouchableOpacity 
              onPress={() => setIsWithdrawVisible(true)}
              style={[styles.actionButton, { backgroundColor: 'rgba(255,255,255,0.2)' }]}
            >
              <ArrowUpRight size={20} color="#fff" />
              <Text style={styles.actionButtonText}>Withdraw</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              onPress={() => setIsTopUpVisible(true)}
              style={[styles.actionButton, { backgroundColor: '#fff' }]}
            >
              <Plus size={20} color="#3e683e" />
              <Text style={[styles.actionButtonText, { color: '#3e683e' }]}>Top Up</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(200)} style={styles.transactionsSection}>
          <Text style={styles.sectionTitle}>Recent Transactions</Text>

          {loading ? (
            <ActivityIndicator size="large" color="#3e683e" style={{ marginTop: 40 }} />
          ) : transactions.length === 0 ? (
            <View style={styles.emptyState}>
              <Clock size={48} color="#c2c8be" />
              <Text style={styles.emptyStateText}>No transactions yet.</Text>
            </View>
          ) : (
            <View style={styles.transactionList}>
              {transactions.map((tx, index) => (
                <View key={tx.transaction_id} style={styles.transactionItem}>
                  <View style={styles.txLeft}>
                    <View style={[
                      styles.txIconContainer, 
                      { backgroundColor: tx.type === 'credit' ? 'rgba(34, 197, 94, 0.1)' : 'rgba(239, 68, 68, 0.1)' }
                    ]}>
                      {tx.type === 'credit' 
                        ? <ArrowDownLeft size={20} color="#22c55e" />
                        : <ArrowUpRight size={20} color="#ef4444" />
                      }
                    </View>
                    <View>
                      <Text style={styles.txDescription}>{tx.description}</Text>
                      <Text style={styles.txDate}>{formatDate(tx.created_at)}</Text>
                    </View>
                  </View>
                  <Text style={[
                    styles.txAmount,
                    { color: tx.type === 'credit' ? '#22c55e' : '#ef4444' }
                  ]}>
                    {tx.type === 'credit' ? '+' : '-'} RM {Number(tx.amount).toFixed(2)}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </Animated.View>
      </ScrollView>

      {/* Top Up Modal */}
      <Modal visible={isTopUpVisible} transparent animationType="fade" onRequestClose={() => setIsTopUpVisible(false)}>
        <View style={styles.modalOverlay}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Top Up Wallet</Text>
              <TouchableOpacity onPress={() => setIsTopUpVisible(false)}>
                <X size={24} color="#1a1c19" />
              </TouchableOpacity>
            </View>
            
            <View style={styles.modalBody}>
              <Text style={styles.inputLabel}>Amount (RM)</Text>
              <TextInput
                style={styles.amountInput}
                placeholder="0.00"
                keyboardType="numeric"
                value={inputAmount}
                onChangeText={setInputAmount}
                autoFocus
              />
              
              <View style={styles.quickAmounts}>
                {[10, 50, 100, 200].map(amt => (
                  <TouchableOpacity 
                    key={amt} 
                    style={styles.quickAmountBtn}
                    onPress={() => setInputAmount(amt.toString())}
                  >
                    <Text style={styles.quickAmountText}>+RM{amt}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <TouchableOpacity 
                style={styles.submitBtn} 
                onPress={() => handleAction('credit')}
                disabled={actionLoading}
              >
                {actionLoading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.submitBtnText}>Confirm Top Up</Text>
                )}
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>

      {/* Withdraw Modal */}
      <Modal visible={isWithdrawVisible} transparent animationType="fade" onRequestClose={() => setIsWithdrawVisible(false)}>
        <View style={styles.modalOverlay}>
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Withdraw Funds</Text>
              <TouchableOpacity onPress={() => setIsWithdrawVisible(false)}>
                <X size={24} color="#1a1c19" />
              </TouchableOpacity>
            </View>
            
            <View style={styles.modalBody}>
              <View style={styles.currentBalanceInfo}>
                <Text style={styles.balanceInfoLabel}>Available to withdraw</Text>
                <Text style={styles.balanceInfoValue}>RM {Number(balance).toFixed(2)}</Text>
              </View>

              <Text style={styles.inputLabel}>Withdraw Amount (RM)</Text>
              <TextInput
                style={styles.amountInput}
                placeholder="0.00"
                keyboardType="numeric"
                value={inputAmount}
                onChangeText={setInputAmount}
                autoFocus
              />

              <View style={styles.bankInfo}>
                <Landmark size={20} color="#73796e" />
                <Text style={styles.bankInfoText}>Withdrawal will be sent to your registered bank account.</Text>
              </View>

              <TouchableOpacity 
                style={[styles.submitBtn, { backgroundColor: '#1a1c19' }]} 
                onPress={() => handleAction('debit')}
                disabled={actionLoading}
              >
                {actionLoading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.submitBtnText}>Confirm Withdrawal</Text>
                )}
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9faf4',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 20,
    backgroundColor: '#ffffff',
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#f4f4ee',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#1a1c19',
  },
  scrollContent: {
    padding: 24,
    paddingBottom: 100,
  },
  balanceCard: {
    backgroundColor: '#3e683e',
    borderRadius: 32,
    padding: 32,
    marginBottom: 32,
    shadowColor: '#3e683e',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 10,
  },
  balanceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  walletIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  balanceLabel: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 14,
    fontWeight: 'bold',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  balanceAmount: {
    color: '#ffffff',
    fontSize: 48,
    fontWeight: '900',
    marginBottom: 32,
  },
  actionButtonsContainer: {
    flexDirection: 'row',
    gap: 16,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    borderRadius: 20,
  },
  actionButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  transactionsSection: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#1a1c19',
    marginBottom: 20,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
  },
  emptyStateText: {
    color: '#73796e',
    fontSize: 16,
    marginTop: 16,
    fontWeight: 'bold',
  },
  transactionList: {
    gap: 16,
  },
  transactionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    padding: 20,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(194, 200, 190, 0.2)',
  },
  txLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    flex: 1,
  },
  txIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txDescription: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1a1c19',
    marginBottom: 4,
  },
  txDate: {
    fontSize: 12,
    color: '#73796e',
    fontWeight: 'bold',
  },
  txAmount: {
    fontSize: 16,
    fontWeight: '900',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    padding: 24,
    paddingBottom: Platform.OS === 'ios' ? 40 : 24,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: '#1a1c19',
  },
  modalBody: {
    gap: 20,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#73796e',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  amountInput: {
    fontSize: 36,
    fontWeight: '900',
    color: '#1a1c19',
    borderBottomWidth: 2,
    borderBottomColor: '#3e683e',
    paddingVertical: 12,
  },
  quickAmounts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 8,
  },
  quickAmountBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: '#f4f4ee',
    borderWidth: 1,
    borderColor: 'rgba(62,104,62,0.1)',
  },
  quickAmountText: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#3e683e',
  },
  submitBtn: {
    backgroundColor: '#3e683e',
    paddingVertical: 20,
    borderRadius: 20,
    alignItems: 'center',
    marginTop: 12,
  },
  submitBtnText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  currentBalanceInfo: {
    backgroundColor: '#f4f4ee',
    padding: 16,
    borderRadius: 16,
    marginBottom: 8,
  },
  balanceInfoLabel: {
    fontSize: 12,
    color: '#73796e',
    fontWeight: 'bold',
    marginBottom: 4,
  },
  balanceInfoValue: {
    fontSize: 18,
    fontWeight: '900',
    color: '#3e683e',
  },
  bankInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#f9faf4',
    padding: 12,
    borderRadius: 12,
  },
  bankInfoText: {
    fontSize: 12,
    color: '#73796e',
    flex: 1,
    fontWeight: '500',
  },
});
