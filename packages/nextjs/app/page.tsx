"use client";

import { useMemo, useState } from "react";
import { Address, AddressInput } from "@scaffold-ui/components";
import type { NextPage } from "next";
import { getAddress, isAddress } from "viem";
import { useAccount, useConnect } from "wagmi";
import {
  AcademicCapIcon,
  ArrowPathIcon,
  CheckCircleIcon,
  ClockIcon,
  MagnifyingGlassIcon,
  PencilSquareIcon,
} from "@heroicons/react/24/outline";
import {
  useScaffoldEventHistory,
  useScaffoldReadContract,
  useScaffoldWriteContract,
  useTargetNetwork,
} from "~~/hooks/scaffold-eth";
import { getParsedError, notification } from "~~/utils/scaffold-eth";

const Home: NextPage = () => {
  const { address: connectedAddress, isConnected } = useAccount();
  const { connectAsync, connectors, isPending: isConnecting } = useConnect();
  const { targetNetwork } = useTargetNetwork();

  const connectMetaMask = async () => {
    const metaMaskConnector = connectors.find(connector => connector.name.toLowerCase().includes("metamask"));
    if (!metaMaskConnector) {
      notification.error("MetaMask не найден в браузере");
      return;
    }

    try {
      await connectAsync({ connector: metaMaskConnector });
    } catch (error) {
      notification.error(getParsedError(error));
    }
  };

  const { data: teacher } = useScaffoldReadContract({
    contractName: "GradesManager",
    functionName: "teacher",
  });
  const { data: myGrade, refetch: refetchMyGrade } = useScaffoldReadContract({
    contractName: "GradesManager",
    functionName: "getMyGrade",
  });

  const [lookupAddress, setLookupAddress] = useState("");
  const lookupAddressArg = useMemo(
    () => (isAddress(lookupAddress) ? getAddress(lookupAddress) : undefined),
    [lookupAddress],
  );
  const { data: lookedUpGrade, refetch: refetchLookedUpGrade } = useScaffoldReadContract({
    contractName: "GradesManager",
    functionName: "getGrade",
    args: [lookupAddressArg],
  });

  const [studentAddress, setStudentAddress] = useState("");
  const [gradeValue, setGradeValue] = useState("");
  const [errorMessage, setErrorMessage] = useState<string>();
  const { writeContractAsync, isMining } = useScaffoldWriteContract({ contractName: "GradesManager" });
  const {
    data: gradeEvents,
    isLoading: isLoadingEvents,
    isFetchingNewEvent,
    refetch: refetchEvents,
    // Local Hardhat usage is exactly the development scenario supported by this hook.
    // eslint-disable-next-line @typescript-eslint/no-deprecated
  } = useScaffoldEventHistory({
    contractName: "GradesManager",
    eventName: "GradeSet",
    fromBlock: 0n,
    blockData: true,
    watch: true,
  });

  const gradeNumber = Number(gradeValue);
  const isGradeValid = Number.isInteger(gradeNumber) && gradeNumber >= 0 && gradeNumber <= 100;
  const canSubmit = isConnected && isAddress(studentAddress) && isGradeValid && !isMining;

  const setGrade = async () => {
    try {
      setErrorMessage(undefined);
      if (!isAddress(studentAddress)) throw new Error("Введите корректный Ethereum-адрес студента");
      if (!isGradeValid) throw new Error("Оценка должна быть целым числом от 0 до 100");

      await writeContractAsync(
        {
          functionName: "setGrade",
          args: [getAddress(studentAddress), gradeNumber],
        },
        {
          onBlockConfirmation: () => notification.success("Оценка сохранена в блокчейне"),
        },
      );

      setLookupAddress(getAddress(studentAddress));
      setGradeValue("");
      await Promise.all([refetchMyGrade(), refetchLookedUpGrade(), refetchEvents()]);
    } catch (error) {
      const message = error instanceof Error && !error.cause ? error.message : getParsedError(error);
      setErrorMessage(message);
    }
  };

  const isTeacher = connectedAddress && teacher && connectedAddress.toLowerCase() === teacher.toLowerCase();

  return (
    <main className="grow bg-base-200 px-4 py-10 sm:px-6">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-8">
        <section className="hero rounded-3xl bg-base-100 shadow-xl">
          <div className="hero-content w-full flex-col py-10 text-center">
            <AcademicCapIcon className="h-14 w-14 text-primary" />
            <div>
              <div className="mb-2 text-sm font-semibold uppercase tracking-[0.3em] text-primary">Scaffold-ETH 2</div>
              <h1 className="text-4xl font-bold sm:text-5xl">Grades Manager</h1>
              <div className="mt-3 text-base-content/70">Чтение и безопасная запись оценок в локальном блокчейне</div>
            </div>

            <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
              {isConnected ? (
                <span className="badge badge-success badge-lg">Кошелёк подключён</span>
              ) : (
                <button className="btn btn-warning btn-sm" disabled={isConnecting} onClick={connectMetaMask}>
                  {isConnecting && <span className="loading loading-spinner loading-xs" />}
                  Подключить MetaMask
                </button>
              )}
              {isTeacher && <span className="badge badge-primary badge-lg">Роль: преподаватель</span>}
            </div>

            <div className="mt-3 flex flex-col items-center gap-2">
              <span className="text-sm font-medium text-base-content/60">Подключённый адрес</span>
              <Address address={connectedAddress} chain={targetNetwork} />
            </div>
          </div>
        </section>

        <section className="grid gap-6 md:grid-cols-2">
          <article className="card border border-base-300 bg-base-100 shadow-lg">
            <div className="card-body">
              <div className="flex items-center gap-3">
                <CheckCircleIcon className="h-8 w-8 text-success" />
                <h2 className="card-title">Моя оценка</h2>
              </div>
              <div className="mt-4 text-6xl font-black text-primary">
                {isConnected ? (myGrade?.toString() ?? "—") : "—"}
              </div>
              <div className="text-sm text-base-content/60">READ-вызов не создаёт транзакцию и не расходует газ.</div>
            </div>
          </article>

          <article className="card border border-base-300 bg-base-100 shadow-lg">
            <div className="card-body">
              <div className="flex items-center gap-3">
                <MagnifyingGlassIcon className="h-8 w-8 text-secondary" />
                <h2 className="card-title">Проверить студента</h2>
              </div>
              <label className="label" htmlFor="lookup-address">
                <span className="label-text">Ethereum-адрес</span>
              </label>
              <div id="lookup-address">
                <AddressInput value={lookupAddress} onChange={setLookupAddress} placeholder="0x..." />
              </div>
              <div className="mt-4 text-lg">
                Оценка: <strong>{lookupAddressArg ? (lookedUpGrade?.toString() ?? "…") : "—"}</strong>
              </div>
            </div>
          </article>
        </section>

        <section className="card border border-base-300 bg-base-100 shadow-xl">
          <div className="card-body">
            <div className="flex items-center gap-3">
              <PencilSquareIcon className="h-8 w-8 text-primary" />
              <div>
                <h2 className="card-title">Выставить или обновить оценку</h2>
                <div className="text-sm text-base-content/60">
                  WRITE-вызов доступен только преподавателю и требует подписи.
                </div>
              </div>
            </div>

            <div className="mt-4 grid gap-5 md:grid-cols-[1fr_180px]">
              <div>
                <label className="label" htmlFor="student-address">
                  <span className="label-text">Адрес студента</span>
                </label>
                <div id="student-address">
                  <AddressInput value={studentAddress} onChange={setStudentAddress} placeholder="0x..." />
                </div>
              </div>
              <div>
                <label className="label" htmlFor="grade-value">
                  <span className="label-text">Оценка (0–100)</span>
                </label>
                <input
                  id="grade-value"
                  className="input input-bordered w-full"
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  placeholder="95"
                  value={gradeValue}
                  onChange={event => setGradeValue(event.target.value)}
                />
              </div>
            </div>

            {errorMessage && <div className="alert alert-error mt-4 text-sm">{errorMessage}</div>}

            <div className="card-actions mt-4 items-center justify-between gap-4">
              <div className="flex items-center gap-1 text-sm text-base-content/60">
                Преподаватель: <Address address={teacher} chain={targetNetwork} size="sm" />
              </div>
              <button className="btn btn-primary min-w-56" disabled={!canSubmit} onClick={setGrade}>
                {isMining ? (
                  <span className="loading loading-spinner loading-sm" />
                ) : (
                  <PencilSquareIcon className="h-5 w-5" />
                )}
                {isMining ? "Транзакция выполняется…" : "Сохранить оценку"}
              </button>
            </div>
          </div>
        </section>

        <section className="card border border-base-300 bg-base-100 shadow-xl">
          <div className="card-body">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <ClockIcon className="h-8 w-8 text-secondary" />
                <div>
                  <h2 className="card-title">История изменений оценок</h2>
                  <div className="text-sm text-base-content/60">
                    События GradeSet обновляются при появлении нового блока.
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {isFetchingNewEvent && <ArrowPathIcon className="h-5 w-5 animate-spin text-secondary" />}
                <span className="badge badge-secondary badge-lg">GradeSet: {gradeEvents?.length ?? 0}</span>
              </div>
            </div>

            {isLoadingEvents ? (
              <div className="mt-6 flex items-center justify-center gap-3 py-8 text-base-content/60">
                <span className="loading loading-spinner loading-md" />
                Загружаем события…
              </div>
            ) : gradeEvents?.length ? (
              <div className="mt-6 overflow-x-auto">
                <table className="table table-zebra">
                  <thead>
                    <tr>
                      <th>Блок / время</th>
                      <th>Студент</th>
                      <th className="text-center">Оценка</th>
                      <th>Преподаватель</th>
                    </tr>
                  </thead>
                  <tbody>
                    {gradeEvents.slice(0, 8).map(event => (
                      <tr key={`${event.transactionHash}-${event.logIndex}`}>
                        <td>
                          <div className="font-semibold">#{event.blockNumber?.toString()}</div>
                          <div className="text-xs text-base-content/50">
                            {event.blockData?.timestamp
                              ? new Date(Number(event.blockData.timestamp) * 1000).toLocaleString("ru-RU")
                              : "—"}
                          </div>
                        </td>
                        <td>
                          <Address address={event.args.student} chain={targetNetwork} size="sm" />
                        </td>
                        <td className="text-center">
                          <span className="badge badge-primary badge-lg font-bold">
                            {event.args.grade?.toString() ?? "—"}
                          </span>
                        </td>
                        <td>
                          <Address address={event.args.teacher} chain={targetNetwork} size="sm" />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="alert mt-6">Изменений пока нет. Сохраните первую оценку выше.</div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
};

export default Home;
