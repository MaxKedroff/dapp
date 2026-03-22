import { useState, useEffect } from "react";
import { ethers } from "ethers";

const TOKEN_ADDRESS = "0xFfc5A2a66Ab379A803F23cCA61b313431f787d3F";


const TOKEN_ABI = [
    "function name() view returns (string)",
    "function symbol() view returns (string)",
    "function decimals() view returns (uint8)",
    "function totalSupply() view returns (uint256)",
    "function balanceOf(address account) view returns (uint256)",
    
    "function transfer(address to, uint256 amount) returns (bool)",
    
    "event Transfer(address indexed from, address indexed to, uint256 value)"
];

function TokenInfo({ provider }) {
    const [tokenName, setTokenName] = useState("");
    const [tokenSymbol, setTokenSymbol] = useState("");
    const [decimals, setDecimals] = useState(18);
    const [totalSupply, setTotalSupply] = useState("0");
    const [userBalance, setUserBalance] = useState("0");
    const [userAddress, setUserAddress] = useState("");
    const [transferTo, setTransferTo] = useState("");
    const [transferAmount, setTransferAmount] = useState("");
    const [isTransferring, setIsTransferring] = useState(false);
    const [transactionStatus, setTransactionStatus] = useState("");
    const [writableContract, setWritableContract] = useState(null);
    const [lastTransfer, setLastTransfer] = useState(null);

    useEffect(() => {
        loadTokenInfo();
    }, [provider]);

    useEffect(() => {
        if (userAddress && provider) {
            loadUserBalance();
        }
    }, [userAddress, provider]);

    async function loadTokenInfo() {
        if (!provider) return;
        
        try {
            const contract = new ethers.Contract(TOKEN_ADDRESS, TOKEN_ABI, provider);
            
            const name = await contract.name();
            const symbol = await contract.symbol();
            const tokenDecimals = await contract.decimals();
            const supply = await contract.totalSupply();
            
            setTokenName(name);
            setTokenSymbol(symbol);
            setDecimals(tokenDecimals);
            
            const formattedSupply = ethers.formatUnits(supply, tokenDecimals);
            setTotalSupply(formattedSupply);
            
            console.log(`Токен: ${name} (${symbol})`);
            console.log(`Десятичных знаков: ${tokenDecimals}`);
            console.log(`Общая эмиссия: ${formattedSupply}`);
            
        } catch (error) {
            console.error("Ошибка загрузки информации о токене:", error);
            setTransactionStatus("Ошибка загрузки информации о токене");
        }
    }

    async function loadUserBalance() {
        if (!provider || !userAddress) return;
        
        try {
            const contract = new ethers.Contract(TOKEN_ADDRESS, TOKEN_ABI, provider);
            const balance = await contract.balanceOf(userAddress);
            const formattedBalance = ethers.formatUnits(balance, decimals);
            setUserBalance(formattedBalance);
            console.log(`Баланс ${userAddress}: ${formattedBalance} ${tokenSymbol}`);
        } catch (error) {
            console.error("Ошибка загрузки баланса:", error);
        }
    }

    async function connectWallet() {
        try {
            if (!window.ethereum) {
                alert("Установите MetaMask для использования этой функции");
                return;
            }
            
            const browserProvider = new ethers.BrowserProvider(window.ethereum);
            
            const accounts = await browserProvider.send("eth_requestAccounts", []);
            const address = accounts[0];
            setUserAddress(address);
            console.log("Подключен кошелек:", address);
            
            const signer = await browserProvider.getSigner();
            
            const contractWithSigner = new ethers.Contract(TOKEN_ADDRESS, TOKEN_ABI, signer);
            setWritableContract(contractWithSigner);
            
            const balance = await contractWithSigner.balanceOf(address);
            const formattedBalance = ethers.formatUnits(balance, decimals);
            setUserBalance(formattedBalance);
            
        } catch (error) {
            console.error("Ошибка подключения кошелька:", error);
            alert("Ошибка подключения кошелька: " + error.message);
        }
    }


    async function checkBalance(address) {
        if (!provider) return;
        if (!address) {
            alert("Введите адрес");
            return;
        }
        
        try {
            const contract = new ethers.Contract(TOKEN_ADDRESS, TOKEN_ABI, provider);
            const balance = await contract.balanceOf(address);
            const formattedBalance = ethers.formatUnits(balance, decimals);
            alert(`Баланс ${address}: ${formattedBalance} ${tokenSymbol}`);
        } catch (error) {
            console.error("Ошибка проверки баланса:", error);
            alert("Ошибка: неверный адрес или проблемы с сетью");
        }
    }


    async function transferTokens() {
        if (!writableContract) {
            alert("Сначала подключите кошелек");
            return;
        }
        
        if (!transferTo || !transferAmount) {
            alert("Введите адрес получателя и сумму");
            return;
        }
        
        if (!ethers.isAddress(transferTo)) {
            alert("Некорректный адрес получателя");
            return;
        }
        
        try {
            setIsTransferring(true);
            setTransactionStatus("Отправка транзакции...");
            

            const amountInWei = ethers.parseUnits(transferAmount, decimals);
            
            console.log(`Отправка ${transferAmount} ${tokenSymbol} на адрес ${transferTo}`);
            

            const tx = await writableContract.transfer(transferTo, amountInWei);
            
            setTransactionStatus(`Транзакция отправлена. Хеш: ${tx.hash.substring(0, 10)}... Ожидание подтверждения...`);
            

            const receipt = await tx.wait();
            
            setTransactionStatus(`✅ Транзакция подтверждена! Блок: ${receipt.blockNumber}`);
            setLastTransfer({
                to: transferTo,
                amount: transferAmount,
                hash: tx.hash,
                blockNumber: receipt.blockNumber
            });
            
            await loadUserBalance();
            
            setTransferTo("");
            setTransferAmount("");
            
        } catch (error) {
            console.error("Ошибка отправки токенов:", error);
            
            if (error.code === "ACTION_REJECTED") {
                setTransactionStatus("❌ Транзакция отклонена пользователем");
            } else if (error.message.includes("insufficient funds")) {
                setTransactionStatus("❌ Недостаточно средств для отправки");
            } else {
                setTransactionStatus(`❌ Ошибка: ${error.message.substring(0, 100)}`);
            }
        } finally {
            setIsTransferring(false);
        }
    }

    return (
        <div className="container">
            <h1>ERC-20 Token Info</h1>
            
            <div className="token-info">
                <h2>Информация о токене</h2>
                <p><strong>Название:</strong> {tokenName || "Загрузка..."}</p>
                <p><strong>Символ:</strong> {tokenSymbol || "..."}</p>
                <p><strong>Десятичных знаков:</strong> {decimals}</p>
                <p><strong>Общая эмиссия:</strong> {totalSupply} {tokenSymbol}</p>
                <p><strong>Адрес контракта:</strong> <code>{TOKEN_ADDRESS}</code></p>
            </div>
            
            <div className="wallet-section">
                <h2>Ваш кошелек</h2>
                
                {!userAddress ? (
                    <button onClick={connectWallet} className="button">
                        Подключить MetaMask
                    </button>
                ) : (
                    <>
                        <p><strong>Адрес:</strong> <code>{userAddress}</code></p>
                        <p><strong>Баланс:</strong> {userBalance} {tokenSymbol}</p>
                        <button onClick={() => loadUserBalance()} className="button-secondary">
                            Обновить баланс
                        </button>
                    </>
                )}
            </div>
            
            <div className="balance-check">
                <h2>Проверить баланс адреса</h2>
                <div className="form-group">
                    <input
                        type="text"
                        placeholder="Введите адрес Ethereum (0x...)"
                        id="checkAddress"
                        className="input-field"
                    />
                    <button 
                        onClick={() => {
                            const addr = document.getElementById("checkAddress").value;
                            checkBalance(addr);
                        }}
                        className="button-secondary"
                    >
                        Проверить
                    </button>
                </div>
                <p className="hint">Пример: 0xeE2d4c1EF974a67E16caD4B19F209697694B4010</p>
            </div>
            
            <div className="transfer-section">
                <h2>Отправить {tokenSymbol}</h2>
                
                <div className="form-group">
                    <label>Адрес получателя:</label>
                    <input
                        type="text"
                        placeholder="0x..."
                        value={transferTo}
                        onChange={(e) => setTransferTo(e.target.value)}
                        className="input-field"
                        disabled={!userAddress}
                    />
                </div>
                
                <div className="form-group">
                    <label>Сумма:</label>
                    <input
                        type="number"
                        step="0.000000000000000001"
                        placeholder={`Количество ${tokenSymbol}`}
                        value={transferAmount}
                        onChange={(e) => setTransferAmount(e.target.value)}
                        className="input-field"
                        disabled={!userAddress}
                    />
                </div>
                
                <button 
                    onClick={transferTokens}
                    disabled={!userAddress || isTransferring}
                    className="button"
                >
                    {isTransferring ? "Отправка..." : `Отправить ${tokenSymbol}`}
                </button>
                
                {transactionStatus && (
                    <div className="transaction-status">
                        <p>{transactionStatus}</p>
                    </div>
                )}
            </div>
            
            {lastTransfer && (
                <div className="last-transfer">
                    <h3>Последняя транзакция</h3>
                    <p>Получатель: <code>{lastTransfer.to}</code></p>
                    <p>Сумма: {lastTransfer.amount} {tokenSymbol}</p>
                    <p>Хеш транзакции: <code>{lastTransfer.hash}</code></p>
                    <p>Блок: {lastTransfer.blockNumber}</p>
                    <p>
                        <a 
                            href={`https://sepolia.etherscan.io/tx/${lastTransfer.hash}`}
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            Посмотреть на Etherscan
                        </a>
                    </p>
                </div>
            )}
        </div>
    );
}

export default TokenInfo;